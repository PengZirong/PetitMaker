import { GROUND_SLAB_Y, WATER_RECESS } from '../geometry/coords';
import { CAP_RADIUS } from '../geometry/terrain/rounded-cap';
import { terraceFace } from './terrace-material';
import { Vector2, type Material } from 'three';

export interface TerrainOptions {
  bevel?: boolean;
  turf?: boolean;
  texture?: boolean;
}

// Keep one uniform per live material, including when three reuses a program after a comparison.
const controls = new WeakMap<Material, { value: Vector2 }>();
export function groundControls(material: Material): { value: Vector2 } {
  let flags = controls.get(material);
  if (!flags) {
    flags = { value: new Vector2(1, 1) };
    controls.set(material, flags);
  }
  return flags;
}

// The terrain mesh deliberately duplicates vertices at creases. Interpolate
// the radius of a rolled lip across its four segments instead of averaging
// adjacent normals across material, height or chunk boundaries.
const roundedNormal = /* glsl */ `
  vRoll = vec3(0.);
  if (uv.x < .5 && uv.y > 0. && uv.y < 1. && normal.y >= 0. && normal.y < .25) {
    // Only submerged turf gets fractional wetness from bankField.
    // The indexed skirt shares normals across the bend, never across
    // the crest, sand or floor.
    vRoll = normal;
  } else if (uv.x >= .5 && normal.y < .999) {
    const float radius = ${CAP_RADIUS};
    float rise = clamp(radius + position.y - uv.x, 0., radius);
    if (abs(normal.x*normal.z) > .001) {
      // Spherical cap corners and their cylindrical extensions share a
      // centre inset from the nearest half-grid intersection. Reject cuts
      // and straight jambs, whose vertices do not lie on this radius.
      vec2 corner = .5*floor(2.*position.xz + .5);
      vec2 delta = position.xz - corner + radius*sign(normal.xz);
      vec3 radial = vec3(delta.x, rise, delta.y)/radius;
      if (abs(dot(radial,radial)-1.) < .001) vRoll = radial;
    } else if (normal.y > .01) {
      float up = rise/radius;
      vec2 side = normalize(normal.xz)*sqrt(max(0.,1.-up*up));
      vRoll = vec3(side.x, up, side.y);
    }
  }
`;

// Vertical clay and turf include the warm return of shaded soil in their
// pigment. Roll that compensation off under strong lateral sun so a turn
// of the wall does not bleach the sediment or its grass foot.
const sideReturn = /* glsl */ `
  if (vBank.x >= .5 && vGridW.y < vBank.x - .04) {
    float wall = 1. - smoothstep(.04,.62,abs(dot(normal,viewMatrix[1].xyz)));
    float exposure = (reflectedLight.directDiffuse.g + reflectedLight.indirectDiffuse.g)
      / max(.01,diffuseColor.g);
    float gain = 1. / (1. + 2.45*wall*max(.0,exposure-.285));
    reflectedLight.directDiffuse *= gain;
    reflectedLight.indirectDiffuse *= gain;
  }
`;

export function bindGround(material: Material, shader: Parameters<Material['onBeforeCompile']>[0]): void {
  shader.uniforms.uLand = groundControls(material);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vBank;\nvarying vec3 vRoll;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBank = uv;\n' + roundedNormal);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec2 uLand;\nvarying vec2 vBank;\nvarying vec3 vRoll;')
    .replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      if (dot(vRoll,vRoll) > .5) normal = normalize(mat3(viewMatrix)*vRoll);
    `)
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + sideReturn);
}

// vBank.x is the summit in world units, vBank.y runs from dry (0) to the waterline (1).
// On a raised terrace the negative Y component encodes the adjacent landing or pool level.
// World-space signals keep the same phase across buckets and fade before they undersample.
export const ground = /* glsl */ `
// With both land effects off, light the original vertex colours directly.
if (uLand.x > 0. || uLand.y > 0.) {
vec3 p = vGridW;
float footprint = length(fwidth(p));
float detail = (1.0 - smoothstep(.022, .125, footprint)) * uLand.y;
float fine = (1.0 - smoothstep(.008, .045, footprint)) * detail;
float up = abs(normalize(cross(dFdx(p), dFdy(p))).y);
if (dot(vRoll,vRoll) > .5) up = normalize(vRoll).y;
// Separate slow changes in pigment from the short tilted blade strokes. Keep the
// contrast of the wider bands below the shadow contrast, even from a high orbit.
vec2 soil = mat2(.819,.574,-.574,.819) * p.xz;
// The blue floor under the translucent water and the cool pebbles
// use their own vertex colours. Skip the three land samples there.
float top = smoothstep(.36, .88, up);
bool grass = diffuseColor.g > max(diffuseColor.r, diffuseColor.b);
float landPatch = .5, grain = .5, fleck = .5;
if (grass || diffuseColor.r > diffuseColor.b) {
  landPatch = meadowNoise(soil * .58);
  grain = meadowNoise(p.xz * 4.6 + vec2(p.y * 1.4, landPatch));
  slabNoise = vec2(landPatch,grain);
  // Only raised walls keep hair detail beyond the lawn's fine cutoff.
  if (fine > 0. || (vBank.x >= .5 && top < 1. && footprint < .048)) {
    fleck = meadowNoise(soil * vec2(23.0,12.5) + vec2(grain * 1.7,landPatch));
  }
}
if (grass) {
  // The combined perturbation cannot exceed .17. Dry lawns and the
  // negative landing heights on a cliff never reach the .42 threshold.
  float damp = 0.;
  if (vBank.y > .249) {
    damp = smoothstep(.42, 1.04, vBank.y + (.22 * (grain - .5) + .12 * (fleck - .5) * fine) * detail);
  }
  float cover = .5 + (landPatch - .5) * uLand.y + .17 * (grain - .5) * detail;
  vec3 lawn = mix(vec3(.061,.296,.028), vec3(.191,.511,.050), cover);
  lawn = mix(lawn, diffuseColor.rgb, .126);
  // Richer spring grass beneath the brighter tips. Preserve the diffuse
  // return in shadowed hollows and the separate sand and wet-bank tones.
  lawn *= mix(vec3(.804,.855,.543),vec3(.638,.732,.383),landPatch);
  lawn *= 1.0 + .095 * (grain - .5) * detail;
  float tips = 0., shade = 0.;
  if (fine > 0.) {
    float crisp = .036 + .16 * (1.0 - fine);
    tips = smoothstep(.75-crisp,.75+crisp,fleck);
    shade = 1.0 - smoothstep(.22-crisp,.22+crisp,fleck);
    lawn += fine * (vec3(.067,.074,.018) * tips - vec3(.031,.057,.007) * shade);
  }
  // Carry a broken shelf of pale, exposed roots over the lip of a
  // river, fading to silt at the wet edge. Reuse the ground samples so
  // the blade pattern stays registered through tile and LOD changes.
  // With no fine strokes the positive wash offset is at most .46.
  if (fine > 0. || vBank.y > .02) {
    float wash = vBank.y + detail * (.49*(grain-.5)+.43*(landPatch-.5)+.17*(fleck-.5)*fine);
    float rush = smoothstep(.49,.78,wash) * (1.-smoothstep(.84,1.11,wash));
    lawn = mix(lawn, vec3(.263,.304,.079), damp * .48);
    lawn += vec3(.053,.023,.007) * rush * detail * (.37+.63*grain);
  }
  float depth = max(0., vBank.x - p.y);
  vec3 earth = lawn;
  float turf = top;
  float foot = 0.;
  // Broad sunlit lawns account for most of the screen. Reserve mineral
  // grain, sediment veins, root fringes and inclusions for exposed edges.
  if (top < 1. && vBank.x >= .5) {
    // On a tier shared by a raised pool and a lawn the usual .30-cell
    // sod would cover the entire exposed .25-cell wall. The roll occupies
    // its first .18 cell. Taper the root mat only on the straight face.
    if (vBank.y < 0. && abs(vBank.x + vBank.y - ${WATER_RECESS}) < .001) {
      float above = p.y + vBank.y;
      float root = .048 + .016*(grain-.5)*detail + .011*(landPatch-.5)*uLand.y
                         + .012*(fleck-.5)*fine;
      float blur = clamp(.58*footprint,.006,.026);
      float strip = 1.-smoothstep(root-blur,root+blur,above);
      strip *= smoothstep(${CAP_RADIUS},${CAP_RADIUS + .012},depth);
      turf = (1.-strip)*uLand.x;
      float wet = 1.-smoothstep(.0,.046,above);
      earth = mix(vec3(.49,.215,.078),vec3(.19,.076,.031),wet);
      earth *= 1. + .21*(grain-.5)*detail + .19*(landPatch-.5)*uLand.y;
    } else {
      ${terraceFace}
    }
  } else if (top < 1.) {
    // The slab bank is only a quarter-cell high above the water. Its UV
    // summit drapes over the submerged toe, so measuring from vBank.x
    // would turn the entire face green. Anchor the root mat to the slab.
    float sub = (${GROUND_SLAB_Y} - p.y) / ${WATER_RECESS};
    // A one-dimensional x+z phase freezes on one diagonal and doubles
    // its frequency on the other. Sample across both axes of the bank.
    float fringe = meadowNoise(soil*12. + vec2(grain*1.36,p.y*2.3));
    float edge = sub - .55 + ((.20*(fringe-.5)+.16*(grain-.5))*detail
                                + .14*(landPatch-.5)*uLand.y);
    float feather = clamp(.67*footprint / ${WATER_RECESS}, .047, .23);
    turf = max(top, (1.-smoothstep(-feather,feather,edge))*uLand.x);
    // The lip shades its own roots. Expose warmer loam underneath and
    // let it darken again where the water meets the wall around a turn.
    float shadow = smoothstep(.17,.64,sub);
    lawn *= 1. - vec3(.19,.29,.16)*shadow*(1.-top);
    float wet = smoothstep(.78,1.04,sub + .13*(grain-.5)*detail);
    earth = mix(vec3(.389,.187,.068),vec3(.143,.073,.032),wet);
    earth *= .79 + .21*smoothstep(.0,.19,edge);
    earth *= 1. + .32*(landPatch-.5)*uLand.y + .24*(grain-.5)*detail;
  }
  if (top > 0.) {
    // Use the same tilted blade marks for both pigment and partial occlusion.
    // Leave the cliff, submerged bed and sandy side of the shore undisturbed.
    bladeShade = top * (1.-damp) * detail *
      (.64*(grain-.5) + .44*(tips-shade)*fine + .15*(landPatch-.5));
    // Retain broad variations beyond the instanced meadow window. A low,
    // broken band of seed heads is filtered before it can alias in the distance.
    // Overlap the geometry window. Strips of warmer seed heads and cooler
    // hollows stay attached to world space as the camera pitches forward.
    float fieldScale = (.24 + .76*smoothstep(.024,.116,footprint + .031*(landPatch-.5))) * top * (1.-damp) * uLand.y;
    vec2 pasture = soil * .117;
    float hollow = meadowNoise(soil*.064+vec2(6.13,8.7));
    float meadow = meadowNoise(pasture + .17 * landPatch + .54*hollow);
    lawn *= mix(vec3(.87,.94,1.06),vec3(1.09,1.02,.91),hollow*fieldScale+.5*(1.-fieldScale));
    // Above ~.2 cells per pixel, the 4.6 cycles/cell grain is subpixel.
    // Keep the larger swath of clover visible without noisy single-pixel sparks.
    float grainWeight = 1.-smoothstep(.092,.226,footprint);
    float stalk = .5 + (grain-.5)*grainWeight;
    float seedHead = smoothstep(.68,.92,stalk) * smoothstep(.39,.68,meadow);
    lawn = mix(lawn, lawn * mix(vec3(.56,.72,.97),vec3(1.25,1.102,.87),smoothstep(.17,.82,meadow))
      + seedHead * vec3(.15,.126,.022), fieldScale);
    float tussock = smoothstep(.43,.65,landPatch) * smoothstep(.59,.82,meadow);
    float straw = smoothstep(.67,.87,stalk);
    lawn += fieldScale * tussock * (vec3(.059,.031,.006) + vec3(.089,.077,.025)*straw);
    // Dry flowering patches. The grass under each patch is left visible.
    float tuftEdge = meadow + .31*(hollow-.5) + .24*(landPatch-.5) + .22*(stalk-.5) + .13*(fleck-.5)*fine;
    float pastureGold = smoothstep(.927,1.07,tuftEdge) * top * (1.-damp) * uLand.y;
    lawn = mix(lawn,vec3(.425,.506,.072)*(.76+.37*stalk),pastureGold*(.33+.18*detail));
    // Interrupted scallops of clover and cool spring growth. The same
    // low-frequency field survives past the last individual grass clump.
    float ribbon = smoothstep(.41,.61,meadow+.145*(stalk-.5)) *
      (1.-smoothstep(.68,.85,meadow+.32*(hollow-.5)));
    float clover = smoothstep(.47,.73,landPatch+.31*(stalk-.5));
    float cool = ribbon * clover * fieldScale;
    lawn = mix(lawn,lawn*vec3(.54,.81,1.44)+vec3(.022,.028,.025),cool);
    // Coarser pasture tones carry the warm flower beds past the geometry
    // window. The hollow field breaks them into groups several cells across.
    if (footprint > .044) {
      float farField = smoothstep(.044,.157,footprint) * fieldScale;
      float bloom = smoothstep(.61,.84,meadow+.37*(landPatch-.5)-.26*(hollow-.5));
      vec3 spring = mix(vec3(.155,.104,.012),vec3(.039,.092,.064),hollow);
      lawn += farField * (spring*bloom - vec3(.025,.051,.002)*ribbon*(1.-clover));
    }

    // Broad flowering colonies are legible between the last 3D blades
    // and the offshore mist. All four fields already serve the grass.
    // A warmer heart sits inside an irregular, more broken yellow rim.
    float dots = (stalk-.5)*.206 + fine*(fleck-.5)*.166;
    float colony = .49*landPatch+.68*meadow-.17*hollow;
    float petalEdge = colony + dots;
    if (petalEdge > .728) {
      float coverGold = smoothstep(.728,.826,petalEdge);
      float petalLight = smoothstep(.73,.96,petalEdge+.176*(stalk-.5));
      vec3 gold = mix(vec3(.491,.449,.047),vec3(.934,.689,.095),petalLight);
      float rangeGold = .47+.41*smoothstep(.023,.114,footprint);
      lawn = mix(lawn,gold,coverGold*rangeGold*top*(1.-damp)*uLand.y);
    }

    // Once petal groups no longer resolve, skip the plot hash and all
    // three distance tests. Masks on both sides of this interval reach zero.
    if (footprint > .012 && footprint < .155) {
      vec2 herbs = mat2(.754,.657,-.657,.754) * p.xz * 1.27;
      float plot = meadowHash(floor(herbs));
      float occupied = plot+.27*(meadow-.55);
      if (occupied > .43) {
        vec2 q = fract(herbs) - .5 + vec2(.36*(plot-.5),.44*(fract(plot*27.)-.5));
        // Stagger and mirror leaves in each group to avoid repeated triads.
        q.x += q.y * .77 * (fract(plot*13.)-.5);
        q.y *= plot < .5 ? -1. : 1.;
        vec2 bladeA = q*vec2(1.1,1.81);
        vec2 bladeB = (q-vec2(.097,.093))*vec2(1.34,1.81);
        vec2 bladeC = (q+vec2(.082,-.092))*vec2(1.08,1.96);
        float d2 = min(min(dot(bladeA,bladeA),dot(bladeB,bladeB)),dot(bladeC,bladeC));
        float blur = footprint*.86;
        // Both leaf and flower weights vanish beyond .142 + blur.
        float reach = .143 + blur;
        if (d2 < reach*reach) {
          float heads = sqrt(d2);
          float group = smoothstep(.43,.68,occupied) * smoothstep(.012,.053,footprint);
          group *= .18 + .82*smoothstep(.24,.66,meadow+.47*(landPatch-.5));
          float leaves = 1.-smoothstep(.043,.142+blur,heads);
          float daisies = 1.-smoothstep(.012,.079+blur,heads);
          float growth = top*(1.-damp)*group*(1.-smoothstep(.06,.155,footprint))*uLand.y;
          lawn = mix(lawn,vec3(.064,.194,.022),leaves*growth*.65);
          lawn += growth*daisies*mix(vec3(.095,.245,.042),vec3(.61,.49,.088),smoothstep(.8,.93,plot));
          vec3 flower = mix(vec3(.74,.42,.25),vec3(.64,.78,.59),smoothstep(.33,.63,hollow));
          lawn += flower * growth * daisies * ribbon * smoothstep(.53,.76,plot);
        }
      }
    }
  }
  diffuseColor.rgb = mix(earth, lawn, max(turf,foot*(1.-damp)));
} else if (diffuseColor.r > diffuseColor.b) {
  vec3 sand = mix(vec3(.82,.56,.266), vec3(1.,.827,.477), landPatch * uLand.y);
  sand *= 1.0 + .13 * (grain-.5) * detail + .21 * (fleck-.5) * fine;
  float wet = smoothstep(.02,1.,vBank.y+.24*(landPatch-.5)+.08*(grain-.5));
  sand *= mix(vec3(1.),vec3(.66,.49,.39),wet);
  diffuseColor.rgb = mix(sand, diffuseColor.rgb, .2);
}
}
`;
