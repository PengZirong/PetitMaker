import { Vector4, type Material } from 'three';

export interface WaterOptions {
  water?: boolean;
  dynamic?: boolean;
  waterfall?: boolean;
  reflections?: boolean;
}

const controls = new WeakMap<Material, { value: Vector4 }>();

export function waterControls(material: Material): { value: Vector4 } {
  let flags = controls.get(material);
  if (!flags) {
    flags = { value: new Vector4(1, 1, 1, 1) };
    controls.set(material, flags);
  }
  return flags;
}

export function bindWater(material: Material, shader: Parameters<Material['onBeforeCompile']>[0], falling: boolean): void {
  shader.uniforms.uWaterFlags = waterControls(material);
  const flow = falling ? '' : 'varying vec2 vFlow;';
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aWaterField; varying vec4 vWaterField;' +
      (falling ? '' : 'attribute vec2 aFlow; ' + flow))
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterField = aWaterField;' + (falling ? '' : ' vFlow = aFlow;'));
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 uWaterFlags; varying vec4 vWaterField;' + flow);
}

// The silhouette and underwater geometry remain depth tested. Approximate refraction by
// sampling a displaced caustic pattern over the visible bed, with no scene-colour copy.
export const water = /* glsl */ `
if (uWaterFlags.x > .5) {
  vec2 p = vGridW.xz;
  float t = uStreamTime * uWaterFlags.y;
  float footprint = length(fwidth(p));
  float fine = 1.0 - smoothstep(.023, .136, footprint);
  float swellDetail = 1.0 - smoothstep(.068, .34, footprint);
  float sea = vWaterField.z;
  float bank = max(abs(vWaterField.x),abs(vWaterField.y));
  float shore = 1.0 - min(1.0,bank);
  float speed = min(1.,length(vFlow));
  // Two offset advection phases bound texture stretch near a change in current.
  float phase = fract(t * .23);
  vec2 drift = vec2(.066, .117) * t;
  float swell = meadowNoise(p*.67 - drift - vFlow * phase);
  if (speed > .001) {
    swell = mix(swell,meadowNoise(p*.67 - drift - vFlow * fract(phase+.5)),abs(2.*phase-1.));
  }
  swell = mix(.5,swell,swellDetail);
  float crossWave = meadowNoise(p*2.6 + vec2(.22,-.093)*t + swell);
  vec2 grad = vec2(swell-.5,(crossWave-.5)*fine);
  vec3 n = normalize(vec3(grad.x*.21, 1., grad.y*.26));
  vec3 eye = normalize(cameraPosition - vGridW);
  float fresnel = pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
  vec3 reflection = reflect(-eye,n);
  vec3 sky = mix(vec3(.81,.895,.968), vec3(.135,.445,.78), smoothstep(.045,.86,reflection.y));
  float depth = smoothstep(0.,1.,.72*shore + .28*vWaterField.w + .18*(swell-.5));
  vec3 deep = mix(vec3(.012,.259,.332), vec3(.012,.177,.405),sea);
  deep = mix(deep,vec3(.024,.414,.552),speed*.55);
  vec3 pool = mix(vec3(.22,.765,.595),deep,depth);
  vec2 bed = p*5.8 + grad*2.6 + vec2(.4,.25)*t;
  float ray = abs(sin(bed.x+sin(bed.y)) + cos(bed.y*1.32+sin(bed.x)));
  float caustic = (1.-smoothstep(.018,.145,ray)) * fine;
  pool += vec3(.078,.133,.086)*caustic*(1.-.72*depth);
  pool += (swell-.5)*vec3(.02,.091,.084);
  // Cool, broken silhouettes of the bank at glancing angles. This is a
  // directional tint, with no dependency on a second scene render.
  float facing = max(0.,dot(vWaterField.xy,reflection.xz));
  float shadeBank = (1.-smoothstep(.09,.88,shore-.29*grad.x-.16*grad.y));
  pool *= 1. - (vec3(.15,.35,.23) + .21 * facing * uWaterFlags.w) * shadeBank * (1.-sea);
  float ripple = sin(p.y*12.8+sin(p.x*5.1+t*.85)+swell*7.+crossWave*1.7-t*1.25);
  float glint = smoothstep(.905,.997,ripple)*smoothstep(.585,.81,crossWave);
  glint *= .41 + .59*smoothstep(.22,.73,swell);
  float sun = smoothstep(.956,1.,dot(reflection,normalize(vec3(.56,.72,.39))));
  float foam = 1.-smoothstep(.008,.112,shore + .105*(crossWave-.48));
  foam *= smoothstep(.32,.78,swell+.25*ripple+.32*(crossWave-.5)) * fine;
  // Vary swash width independently of the waves, retaining the actual
  // shoreline. A receding edge and smaller broken breaker run in parallel.
  float travel = .5+.5*sin(t*1.63 + dot(p,vec2(.64,.71)) + 4.*swell);
  float front = .27+.35*travel+.24*grad.x+.18*grad.y;
  float aa = min(.15, .48*fwidth(shore));
  float wash = 1.-smoothstep(front-.15-aa,front+.05+aa,shore);
  float surge = 1.-smoothstep(.025,.096+aa,abs(shore-front));
  float breaker = 1.-smoothstep(.015,.073+aa,abs(shore-.74-.14*grad.x-.08*travel));
  float surf = (.41*wash+.81*surge+.52*breaker*smoothstep(.38,.68,crossWave));
  surf *= sea*swellDetail*(1.-smoothstep(.90,.998,shore));
  foam = max(foam, min(1.,surf));
  pool = mix(pool, vec3(.17,.74,.655), sea*(1.-smoothstep(.08,.98,shore))*.84);
  pool = mix(pool,sky,(.059+.48*fresnel)*uWaterFlags.w);
  pool += vec3(.94,.915,.74) * (glint*.48*fine + .39*sun*uWaterFlags.w*swellDetail);
  diffuseColor.rgb = mix(pool,vec3(.85,1.,.94),foam*.87);
  diffuseColor.a = mix(diffuseColor.a, .52+.34*depth, .7) + .17*foam;
}
`;

export const fall = /* glsl */ `
if (uWaterFlags.z > .5) {
  float t = uStreamTime * uWaterFlags.y;
  float along = dot(vGridW.xz,vec2(vWaterField.w,-vWaterField.z));
  float fine = 1.-smoothstep(.04,.18,fwidth(along));
  float h = vWaterField.y;
  // Use the lip height and downstream position to de-correlate successive drops.
  // Neighbouring sheets at the same drop still meet without a phase seam.
  float offset = (vGridW.y+h)*1.71 + dot(vGridW.xz,vWaterField.zw)*.61;
  float stream = sqrt(max(0.,h)+.065) * 4.8 - t*3.9 + offset;
  float ribbon = meadowNoise(vec2(along*1.28 + offset*2.54, offset*1.4));
  float shear = .27*sin(2.7*along+offset*5.) * min(1.,h);
  float curtain = meadowNoise(vec2((along+shear)*3.65+offset,stream*.44));
  float thread = meadowNoise(vec2((along+shear)*16. + 1.4*curtain + offset*4.,stream*1.35));
  float foot = 1.-smoothstep(.03,.16+.32*ribbon,vWaterField.x-.14*thread);
  float crest = 1.-smoothstep(.0,.025+.16*ribbon,h-.041*curtain);
  float jet = smoothstep(.29,.76,ribbon*.53+curtain*.47);
  float white = smoothstep(.51,.84,thread) * fine * (.21+.61*jet);
  vec3 sheet = mix(vec3(.016,.197,.317),vec3(.25,.724,.756),jet);
  float froth = min(1.,white+.82*foot+.49*crest+.27*jet*curtain);
  diffuseColor.rgb = mix(sheet,vec3(.824,1.,1.),froth);
  diffuseColor.a = .73 + .21*jet + .055*max(foot,white);
}
`;
