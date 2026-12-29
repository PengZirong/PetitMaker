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
  if (uv.x >= .5 && normal.y < .999) {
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
// On a raised terrace the negative Y component encodes the adjacent landing.
// World-space signals keep the same phase across buckets and fade before they undersample.
export const ground = /* glsl */ `
vec3 p = vGridW;
float footprint = length(fwidth(p));
float detail = (1.0 - smoothstep(.022, .125, footprint)) * uLand.y;
float fine = (1.0 - smoothstep(.008, .045, footprint)) * detail;
float up = abs(normalize(cross(dFdx(p), dFdy(p))).y);
if (dot(vRoll,vRoll) > .5) up = normalize(vRoll).y;
// Separate slow changes in pigment from the short tilted blade strokes. Keep the
// contrast of the wider bands below the shadow contrast, even from a high orbit.
vec2 soil = mat2(.819,.574,-.574,.819) * p.xz;
float landPatch = meadowNoise(soil * .58);
float grain = meadowNoise(p.xz * 4.6 + vec2(p.y * 1.4, landPatch));
float fleck = meadowNoise(soil * vec2(23.0,12.5) + vec2(grain * 1.7,landPatch));
float crisp = .036 + .16 * (1.0 - fine);
float damp = smoothstep(.42, 1.04, vBank.y + (.22 * (grain - .5) + .12 * (fleck - .5) * fine) * detail);
if (diffuseColor.g > max(diffuseColor.r, diffuseColor.b)) {
  float cover = .5 + (landPatch - .5) * uLand.y + .17 * (grain - .5) * detail;
  vec3 lawn = mix(vec3(.061,.296,.028), vec3(.191,.511,.050), cover);
  lawn = mix(lawn, diffuseColor.rgb, .126);
  // Richer spring grass beneath the brighter tips. Preserve the diffuse
  // return in shadowed hollows and the separate sand and wet-bank tones.
  lawn *= mix(vec3(.804,.855,.543),vec3(.638,.732,.383),landPatch);
  lawn *= 1.0 + .095 * (grain - .5) * detail;
  float tips = smoothstep(.75-crisp,.75+crisp,fleck);
  float shade = 1.0 - smoothstep(.22-crisp,.22+crisp,fleck);
  lawn += fine * (vec3(.067,.074,.018) * tips - vec3(.031,.057,.007) * shade);
  // Carry a broken shelf of pale, exposed roots over the lip of a
  // river, fading to silt at the wet edge. Reuse the ground samples so
  // the blade pattern stays registered through tile and LOD changes.
  float wash = vBank.y + detail * (.49*(grain-.5)+.43*(landPatch-.5)+.17*(fleck-.5)*fine);
  float rush = smoothstep(.49,.78,wash) * (1.-smoothstep(.84,1.11,wash));
  lawn = mix(lawn, vec3(.263,.304,.079), damp * .48);
  lawn += vec3(.053,.023,.007) * rush * detail * (.37+.63*grain);
  float depth = max(0., vBank.x - p.y);
  vec3 earth = lawn;
  float top = smoothstep(.36, .88, up);
  float turf = top;
  float foot = 0.;
  // Broad sunlit lawns account for most of the screen. Reserve mineral
  // grain, sediment veins, root fringes and inclusions for exposed edges.
  if (top < 1. && vBank.x >= .5) {
    ${terraceFace}
  } else if (top < 1.) {
    float fringe = meadowNoise(vec2((p.x+p.z)*17. + grain*1.36, p.y*2.3));
    float lip = .218 + (.092 * (grain - .5) + .084 * (fringe - .5) + .048 * (landPatch - .5)) * detail;
    float feather = .008 + min(.06, footprint * .54);
    float grass = 1.0 - smoothstep(lip - feather, lip + feather, depth);
    turf = max(top, grass * uLand.x);
    lawn *= 1.0 - .208 * smoothstep(.108, .29, depth) * (1.0 - top) * uLand.x;
    // A dark root seam and a warm lip lead into gently tilted sediment, continuous around a turn.
    float line = p.y * 2.3 + .27 * landPatch + .09 * grain + dot(p.xz, vec2(.055,-.073));
    float wave = .5 + .5 * sin(line * 6.2831853);
    float grainWall = meadowNoise(vec2((p.x+p.z)*3.2, p.y*8.0) + grain);
    float strata = (.048 * (wave-.5) + .118 * (grainWall-.5) - .046 * smoothstep(.86,.98,wave)) * detail;
    // Pale mineral band between a deeper root layer and the warm,
    // gently sloping sandstone face. Shade by height below the actual crest.
    float strataEdge = depth + (.026*(grain-.5)+.083*(landPatch-.5)) * uLand.y;
    float ledge = smoothstep(.436,.511,strataEdge) * (1.-smoothstep(.557,.614,strataEdge));
    earth = mix(vec3(.89,.538,.156), vec3(1.14,.784,.27),smoothstep(.264,.455,strataEdge));
    earth += vec3(.48,.416,.248) * ledge;
    earth *= 1. - .21*smoothstep(.746,.957,strataEdge);
    earth *= 1.0 + strata + .19 * (landPatch - .5) * uLand.y;
    earth *= 1.0 - .19 * (1.0 - smoothstep(.0, .073 + feather, abs(depth-lip))) * uLand.x;
    earth *= mix(.66, 1., smoothstep(.0,.18,p.y));
    // Irregular sand inclusions in the exposed soil. Fold X and Z into a
    // continuous horizontal coordinate across corners, independent of chunks.
    vec2 face = vec2(p.x + p.z, p.y) * vec2(5.3, 8.7);
    face.x += floor(face.y) * .53;
    float seed = meadowHash(floor(face));
    vec2 chip = fract(face) - .5 + .29 * vec2(cos(seed*31.),sin(seed*57.));
    float stone = (1. - smoothstep(.11,.25,length(chip))) * smoothstep(.66,.86,seed);
    earth += stone * detail * (vec3(.21,.15,.072) - .41 * max(0.,-chip.y));
    // Dappled fringe of wild straw at the waterline, varied along the bank.
    float bank = smoothstep(.37,.85,vBank.y + (grain - .5) * .55 + (landPatch - .5) * .48);
    lawn = mix(lawn, vec3(.51,.332,.118) * (.79+.42*grain), bank * detail * (.14+.51*(1.-top)));
    // vBank.y is a proximity mask, not the height of the rolled face.
    // The overhang and buried toe have independent UV weights. Follow
    // the water plane to keep the lower turf damp through every bend.
    float sub = (${GROUND_SLAB_Y} - p.y) / ${WATER_RECESS};
    float heel = smoothstep(.17,.48,vBank.y) * (1.-top) * detail;
    float wetEdge = sub + (fringe-.5)*.39 + (grain-.5)*.33 + (landPatch-.5)*.38;
    vec3 roots = mix(vec3(.238,.122,.042),vec3(.329,.245,.081),fringe);
    lawn = mix(lawn,roots,heel*smoothstep(.26,.79,wetEdge)*.84);
    lawn *= 1.-vec3(.47,.48,.29)*smoothstep(.53,1.07,wetEdge)*heel;
    // Follow the water plane through both the rolled corner and the
    // straight run. The upper grass and lower ochre soil share a soft edge.
    float strand = smoothstep(.22,.39,sub + .072*(grain-.5));
    float loam = smoothstep(.43,.72,sub+.083*(fringe-.5)+.066*(landPatch-.5));
    lawn = mix(lawn, mix(vec3(.092,.226,.025),vec3(.126,.059,.022),loam),
      strand*(1.-top)*uLand.x*.68);
    float rootLine = p.y + (.5-fringe)*.092 + (.5-grain)*.037;
    foot = (1.-smoothstep(.027,.073,rootLine)) * uLand.x;
    lawn = mix(lawn, vec3(.121,.346,.026) * (.9+.24*grain), foot*(1.-top)*(1.-damp));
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
    float farField = smoothstep(.044,.157,footprint) * fieldScale;
    float bloom = smoothstep(.61,.84,meadow+.37*(landPatch-.5)-.26*(hollow-.5));
    vec3 spring = mix(vec3(.155,.104,.012),vec3(.039,.092,.064),hollow);
    lawn += farField * (spring*bloom - vec3(.025,.051,.002)*ribbon*(1.-clover));

    // Once petal groups no longer resolve, skip the plot hash and all
    // three distance tests. Masks on both sides of this interval reach zero.
    if (footprint > .012 && footprint < .155) {
      vec2 herbs = mat2(.754,.657,-.657,.754) * p.xz * 1.27;
      float plot = meadowHash(floor(herbs));
      vec2 q = fract(herbs) - .5 + vec2(.36*(plot-.5),.44*(fract(plot*27.)-.5));
      // Stagger and mirror leaves in each group to avoid repeated triads.
      q.x += q.y * .77 * (fract(plot*13.)-.5);
      q.y *= plot < .5 ? -1. : 1.;
      float bladeA = length(q*vec2(1.1,1.81));
      float bladeB = length((q-vec2(.097,.093))*vec2(1.34,1.81));
      float bladeC = length((q+vec2(.082,-.092))*vec2(1.08,1.96));
      float heads = min(min(bladeA,bladeB),bladeC);
      float blur = footprint*.86;
      float group = smoothstep(.43,.68,plot+.27*(meadow-.55)) * smoothstep(.012,.053,footprint);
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
  diffuseColor.rgb = mix(earth, lawn, max(turf,foot*(1.-damp)));
} else if (diffuseColor.r > diffuseColor.b) {
  vec3 sand = mix(vec3(.82,.56,.266), vec3(1.,.827,.477), landPatch * uLand.y);
  sand *= 1.0 + .13 * (grain-.5) * detail + .21 * (fleck-.5) * fine;
  float wet = smoothstep(.02,1.,vBank.y+.24*(landPatch-.5)+.08*(grain-.5));
  sand *= mix(vec3(1.),vec3(.66,.49,.39),wet);
  diffuseColor.rgb = mix(sand, diffuseColor.rgb, .2);
}
`;
