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

export function bindGround(material: Material, shader: Parameters<Material['onBeforeCompile']>[0]): void {
  shader.uniforms.uLand = groundControls(material);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vBank;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBank = uv;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec2 uLand;\nvarying vec2 vBank;');
}

// vBank.x is the summit in world units, vBank.y runs from dry (0) to the waterline (1).
// World-space signals keep the same phase across buckets and fade before they undersample.
export const ground = /* glsl */ `
vec3 p = vGridW;
float footprint = length(fwidth(p));
float detail = (1.0 - smoothstep(.022, .125, footprint)) * uLand.y;
float fine = (1.0 - smoothstep(.008, .045, footprint)) * detail;
float up = abs(normalize(cross(dFdx(p), dFdy(p))).y);
float landPatch = meadowNoise(p.xz * .48);
float grain = meadowNoise(p.xz * 4.6 + vec2(p.y * 1.4, landPatch));
float fleck = meadowNoise(p.xz * 17.0 + grain * 1.35);
float damp = smoothstep(.52, 1.03, vBank.y + .13 * (grain - .5) * detail);
if (diffuseColor.g > max(diffuseColor.r, diffuseColor.b)) {
  float cover = mix(.5, smoothstep(.17, .87, landPatch + .16 * (grain - .5)), uLand.y);
  vec3 lawn = mix(vec3(.12,.37,.094), vec3(.405,.655,.139), cover);
  lawn = mix(lawn, diffuseColor.rgb, .18);
  lawn *= 1.0 + .14 * (grain - .5) * detail;
  lawn += fine * vec3(.075,.074,.018) * (smoothstep(.69,.76,fleck) - .15);
  lawn = mix(lawn, vec3(.48,.36,.14), damp * .66);
  float depth = max(0., vBank.x - p.y);
  float lip = .225 + (.12 * (grain - .5) + .064 * (fleck - .5) * fine) * detail;
  float feather = .014 + min(.08, footprint * .62);
  float grass = 1.0 - smoothstep(lip - feather, lip + feather, depth);
  float top = smoothstep(.36, .88, up);
  float turf = max(top, grass * uLand.x);
  lawn *= 1.0 - .31 * smoothstep(.095, .25, depth) * (1.0 - top) * uLand.x;
  // A dark root seam and a warm lip lead into gently tilted sediment, continuous around a turn.
  float line = p.y * 2.3 + .27 * landPatch + .09 * grain + dot(p.xz, vec2(.055,-.073));
  float wave = .5 + .5 * sin(line * 6.2831853);
  float grainWall = meadowNoise(vec2((p.x+p.z)*3.2, p.y*8.0) + grain);
  float strata = (.08 * (wave-.5) + .08 * (grainWall-.5) - .07 * smoothstep(.88,.98,wave)) * detail;
  vec3 earth = mix(vec3(.64,.37,.18), vec3(.386,.184,.092), smoothstep(.22,1.12,depth));
  earth += vec3(.108,.098,.07) * (1.0 - smoothstep(.31,.44,depth));
  earth *= 1.0 + strata + .19 * (landPatch - .5) * uLand.y;
  earth *= 1.0 - .34 * (1.0 - smoothstep(.0, .073 + feather, abs(depth-lip))) * uLand.x;
  earth *= mix(.66, 1., smoothstep(.0,.18,p.y));
  diffuseColor.rgb = mix(earth, lawn, turf);
} else if (diffuseColor.r > diffuseColor.b) {
  vec3 sand = mix(vec3(.82,.56,.266), vec3(1.,.827,.477), landPatch * uLand.y);
  sand *= 1.0 + .13 * (grain-.5) * detail + .21 * (fleck-.5) * fine;
  sand *= mix(vec3(1.),vec3(.69,.66,.62),damp);
  diffuseColor.rgb = mix(sand, diffuseColor.rgb, .2);
}
`;
