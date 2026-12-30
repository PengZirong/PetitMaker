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
  // Relief affects irradiance. The dry ground's albedo stays in the
  // catalog colour space, including the distinct colour of each tier.
  reflectedLight.directDiffuse *= landGain;
  reflectedLight.indirectDiffuse *= mix(1., landGain, .72);
  // Model a second pass through overlapping grass blades using the
  // receiving surface itself as the filter. The understorey sees more
  // filtered skylight than a tip in direct sun. Do this after the coast
  // blend so the filter goes to zero over exposed sand, rock and clay.
  vec3 paint = diffuseColor.rgb;
  float green = paint.g - max(paint.r,paint.b);
  if (green > 0. && uLand.y > 0. && grassShare > 0.) {
    float canopy = grassShare * smoothstep(.0,.18,green) * smoothstep(.18,.76,paint.g);
    vec3 through = paint / max(.02,paint.g);
    vec3 absorbed = (1. - through) * canopy;
    reflectedLight.directDiffuse *= 1. - absorbed * (.78 - .32 * bladeShade);
    reflectedLight.indirectDiffuse *= 1. - absorbed * (.96 - .19 * bladeShade);
    reflectedLight.indirectDiffuse *= 1. - .16 * canopy;
  }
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
  grassShare = 1.;
  // The combined perturbation cannot exceed .17. Dry lawns and the
  // negative landing heights on a cliff never reach the .42 threshold.
  float damp = 0.;
  if (vBank.y > .249) {
    damp = smoothstep(.42, 1.04, vBank.y + (.22 * (grain - .5) + .12 * (fleck - .5) * fine) * detail);
  }
  // A zone or raised terrace has an authored colour, not a grass texture.
  // Resolve the tip and its shadow from a single stroke sample. The same
  // field breaks up projected shadows on the receiving side of the lawn.
  float crisp = .036 + .16*(1.-fine);
  float tips = smoothstep(.75-crisp,.75+crisp,fleck);
  float shade = 1.-smoothstep(.22-crisp,.22+crisp,fleck);
  float blade = .64*(grain-.5) + .44*(tips-shade)*fine + .15*(landPatch-.5);
  bladeShade = top * (1.-damp) * detail * blade;
  float lawnLight = .56 + .21*(landPatch-.5) + .24*bladeShade;
  // Broad areas still have a soft change of exposure beyond the last
  // blades. Keep the high-frequency noise out of the distant silhouette.
  float meadow = meadowNoise(soil*.117 + .22*landPatch);
  float swath = smoothstep(.26,.78,meadow+.21*(landPatch-.5));
  landGain = mix(1., (lawnLight+.12*(swath-.5))*(1.-.32*damp), uLand.y);
  vec3 lawn = diffuseColor.rgb;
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
  // Only the exposed cross-section has a separate soil layer.
  if (top < 1.) diffuseColor.rgb = mix(earth, lawn, max(turf,foot*(1.-damp)));
} else if (diffuseColor.r > diffuseColor.b) {
  // The two warm zones have different source colours. Do not collapse
  // them into a common dune tint when applying dry grain or wet shading.
  float wet = smoothstep(.02,1.,vBank.y+.24*(landPatch-.5)+.08*(grain-.5));
  float ripple = .17*(landPatch-.5) + .13*(grain-.5)*detail + .21*(fleck-.5)*fine;
  landGain = mix(1.,(.94+ripple)*(1.-.49*wet),uLand.y);
}
}
`;
