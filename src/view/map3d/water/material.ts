import { WAKE_RADIUS } from './wake';
import { daylight } from '../render-profiles/daylight';
import { GROUND_SLAB_Y, WATER_RECESS } from '../geometry/coords';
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

export function bindWater(material: Material, shader: Parameters<Material['onBeforeCompile']>[0], falling: boolean, ocean = false): void {
  shader.uniforms.uWaterFlags = waterControls(material);
  // Let the stock vertex colour pass all the way through Lambert. Keep the
  // original opacity separate from the outer ocean's later coverage fade.
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat waterOpacity = diffuseColor.a;')
    .replace('void main() {', spillColour + '\nvoid main() {')
    .replace('#include <opaque_fragment>', (falling ? fall : water) + '\n#include <opaque_fragment>');
  if (!falling) shader.fragmentShader = '#define HQ_SUN 1\n#define HQ_SHELF\n' + shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + bedFunctions)
    .replace('#include <color_fragment>', 'float rippleSlope = 0., seaSpray = 0.;\n#include <color_fragment>')
    .replace('#include <opaque_fragment>', `
      #ifdef USE_SHADOWMAP
        // A deck cuts off sunlight travelling to the sand and back.
        // Reuse the Lambert pass, including the penumbra on the water.
        outgoingLight *= 1.-vec3(.49,.38,.065)*blocked*vWaterField.z*uWaterFlags.x;
        // Moving water refracts the edge of a deck shadow. The dry
        // banks, full shadow, direct sun and ocean all remain untouched.
        float penumbra = blocked*(1.-blocked)*(1.-vWaterField.z);
        outgoingLight *= 1.+.69*penumbra*rippleSlope;
      #endif
      #include <opaque_fragment>
    `);
  if (falling) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
    '#include <normal_fragment_maps>\n'+rollNormal);
  const flow = falling ? 'varying vec4 vPulse;' : 'varying vec2 vFlow; varying float vLip; varying float vLipNotch;';
  const arrival = falling || ocean ? '' : 'varying float vWake;';
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aWaterField; varying vec4 vWaterField;' +
      ((falling ? 'attribute vec4 aPulse; attribute float aSprayRise; ' : 'attribute vec3 aFlow; ') + flow) +
      (arrival ? 'attribute float aWake;' + arrival : ''))
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWaterField = aWaterField;' + (falling
      ? ` vPulse = aPulse; vWaterField.x -= aSprayRise * ${WATER_RECESS};`
      : ` vFlow = aFlow.xy; vLip = aFlow.z; ${arrival ? 'vWake = aWake;' : ''}
        // Three wet quadrants with the dry one downstream. Cardinal
        // flow and the half-integer bank direction are exactly representable.
        vLipNotch = aFlow.z * float(aWaterField.z == 0. && aWaterField.w == .75 &&
                                    dot(aWaterField.xy,aFlow.xy) == .5);`));
  // Outer strips have the fixed tuple supplied by waterField without a
  // map. Exposing it as a constant removes inland flow, bed and cascade
  // branches there. Edited buckets always retain all interpolated inputs.
  const inputs = ocean
    ? 'const vec4 vWaterField = vec4(0.,0.,1.,1.); const vec2 vFlow = vec2(0.); const float vLip = 0.; const float vLipNotch = 0.; const float vWake = 0.;'
    : 'varying vec4 vWaterField;' + flow + arrival;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 uWaterFlags;' + inputs);
}

// Replace the flat lighting break where the fan at the lip meets its
// first descending quad. Turn the lighting normal from skyward to the
// flow direction over a longer distance for a faster stream. Downstream
// keep the broad folds but soften the quarter-column flat normals.
const rollNormal = /* glsl */ `
if (uWaterFlags.z > .5) {
  float advance = vPulse.y+.87*vWaterField.y;
  float bend = smoothstep(.054,.184+.198*vPulse.x,advance);
  vec3 face = vec3(vWaterField.z,0.,vWaterField.w);
  vec3 roll = normalize(mat3(viewMatrix)*mix(vec3(0.,1.,0.),face,bend));
  float aligned = smoothstep(.02,.64,dot(normal,roll));
  float influence = .86-.49*smoothstep(.067,.38,vWaterField.y);
  // A connecting ribbon shares the two jets' falling direction.
  // Ease each adjacent front into that same normal before reaching
  // the join. Keep the real face on the backside and outer caps.
  if (vPulse.z > .5) normal = roll;
  else normal = normalize(mix(normal,roll,aligned*max(influence,vPulse.w)));
}
`;

const spillColour = /* glsl */ `
// Two passages through a layer, from the surface to the bed and back.
// A rational falloff keeps the short and long paths smooth at the lip.
vec3 throughWater(vec3 lit, vec3 absorption, float path) {
  vec3 transmission = 1. / (1. + absorption * path);
  return lit * transmission * transmission;
}
// a' = 1 - (1-a)/(1+a*path). Return the gain so mesh opacity and
// coverage (including a zero-alpha texel) remain multiplicative.
float opacityGain(float a, float path) {
  return (1.+path)/(1.+a*path);
}
// Pool and curtain have different opacity and share the same moving
// reflection on both sides of their common edge, in world coordinates.
vec3 spillTint(vec3 lit, float light, vec2 site, float time, float reflections) {
  float fold = meadowNoise(site*6.84 + vec2(.65,-1.16)*time);
  float flash = smoothstep(.69,.92,fold)*reflections;
  return throughWater(lit,vec3(2.,1.,1.7),1.08-.13*fold) + vec3(.023,.048,.061)*flash*light;
}
`;

// Nearest and next-nearest refracted sites. Moving only the lens phase,
// not the gravel centres, keeps stones fixed when the current changes.
const bedFunctions = /* glsl */ `
// Round, independently sized alluvial stones with a silt gap between
// them. Only four integer sites can reach a pixel. Even at maximum
// radius the shadow, jitter and AA remain inside a single cell.
float gravel(vec2 p, float pixel) {
  vec2 cell = floor(p), uv = fract(p);
  float variation = 0.;
  float blur = min(.115,pixel*1.48);
  for(int row=0;row<=1;row++) for(int col=0;col<=1;col++) {
    vec2 offset = vec2(float(col),float(row));
    vec2 site = cell+offset;
    vec3 h = fract(vec3(site.xyx)*vec3(.1531,.119,.171));
    h += dot(h,h.yzx+23.13);
    vec3 rnd = fract((h.xxy+h.yzz)*h.zyx);
    vec2 q = uv-offset-.41*(rnd.xy-.5);
    float light = dot(q,vec2(-.91,.24));
    q.x += .3*(rnd.y-.5)*q.y;
    q.y *= 1.+.43*rnd.x;
    float d = length(q);
    float size = .116+.376*rnd.z;
    // Both masks must vanish. The upstream shadow can extend beyond
    // the visible stone, even at zero blur. Use the same displaced
    // distances as the two ramps and keep a float guard at their rims.
    if (d > size+blur+.001 && d+light*.27 > size+.045+blur+.001) continue;
    float surface = 1.-smoothstep(size*.69-blur,size+blur,d);
    // Low relief instead of a dark ring. Light hits the upstream face,
    // with a soft penumbra on the opposite side only.
    float halfTone = light / size;
    float shadow = 1.-smoothstep(size*.67-blur,size+.045+blur,d+light*.27);
    float rim = smoothstep(.21,.79,halfTone);
    variation += surface*(.21*(rnd.y-.31)+.26*halfTone+.093*rim)
        - .156*shadow*(1.-smoothstep(-.74,.07,halfTone));
  }
  return clamp(variation,-.51,.48);
}

// Evaluate a single site with the original world-space hash and motion.
// The centre gives an initial upper bound even before visiting row -1.
vec2 riverSite(vec2 tile, vec2 cell, vec2 uv, float time, float limit) {
  vec2 id = tile + cell;
  vec3 h = fract(vec3(id.xyx)*vec3(.1531,.119,.171));
  h += dot(h,h.yzx+23.13);
  vec2 r = fract((h.xx+h.yz)*h.zy);
  vec2 anchor = cell + .19 + .62*r;
  // The hash locates the site more precisely than its tile. Before
  // evaluating both sines, bound all phases of its .13-cell motion.
  // The centre always runs. A rejected neighbour returns the same
  // sentinel as the empty slots, leaving all three distances intact.
  if (limit > 0.) {
    vec2 gap = max(abs(uv-anchor)-.131,vec2(0.));
    if (dot(gap,gap) > limit) return vec2(10.,0.);
  }
  vec2 samplePoint = anchor + .13*sin(time+6.28*r.yx);
  return vec2(dot(uv-samplePoint, uv-samplePoint),r.x);
}

// best.xyz holds the three squared distances, best.w the nearest seed.
// An earlier neighbour takes an exact tie, a later one leaves it alone.
void riverNeighbour(inout vec4 best, vec2 tile, vec2 uv, float time, vec2 margin,
                    vec2 cell, float gapSq, bool earlier) {
  float d = best.x;
  // Retain all possible third-site junctions (.119 in squared distance)
  // and second-site glow or foam within the current linear support.
  float reach = min(2.*d+margin.x,1.5*d+margin.y);
  float limit = max(d+.120,min(best.y,reach));
  if (gapSq > limit) return;
  vec2 site = riverSite(tile,cell,uv,time,limit);
  best.z = min(best.z,max(site.x,best.y));
  best.y = min(best.y,max(site.x,d));
  bool wins = earlier ? site.x <= d : site.x < d;
  best.w = wins ? site.y : best.w;
  best.x = min(d,site.x);
}

vec4 riverCells(vec2 coord, float time, float lensBlur) {
  vec2 tile = floor(coord);
  vec2 uv = fract(coord);
  vec2 centre = riverSite(tile,vec2(0.),uv,time,0.);
  vec4 best = vec4(centre.x,10.,10.,centre.y);
  // (sqrt(d)+R)^2 is bounded by both 2*d+2*R^2 and 1.5*d+3*R^2.
  // The second is tighter when d > 2*R^2. Round outwards at the rim.
  float support = .112 + lensBlur;
  vec2 margin = vec2(2.,3.)*support*support + .002;
  // Animated sites stay inside [.06,.94] per axis. Share the four
  // squared axis bounds and use zero along a shared row or column.
  vec2 lo = uv+.059, hi = 1.059-uv;
  lo *= lo;
  hi *= hi;
  // Expand the fixed stencil. Walk outwards from the centre in both
  // directions of the original row-major order, preserving tie priority.
  riverNeighbour(best,tile,uv,time,margin,vec2(-1., 0.),lo.x,     true);
  riverNeighbour(best,tile,uv,time,margin,vec2( 1., 0.),hi.x,     false);
  riverNeighbour(best,tile,uv,time,margin,vec2( 1.,-1.),hi.x+lo.y,true);
  riverNeighbour(best,tile,uv,time,margin,vec2(-1., 1.),lo.x+hi.y,false);
  riverNeighbour(best,tile,uv,time,margin,vec2( 0.,-1.),lo.y,     true);
  riverNeighbour(best,tile,uv,time,margin,vec2( 0., 1.),hi.y,     false);
  riverNeighbour(best,tile,uv,time,margin,vec2(-1.,-1.),lo.x+lo.y,true);
  riverNeighbour(best,tile,uv,time,margin,vec2( 1., 1.),hi.x+hi.y,false);
  return vec4(sqrt(best.x),sqrt(best.y)-sqrt(best.x),best.w,best.z-best.x);
}
`;

// The silhouette and underwater geometry remain depth tested. Approximate refraction by
// sampling a displaced caustic pattern over the visible bed, with no scene-colour copy.
const water = /* glsl */ `
#ifdef USE_SHADOWMAP
  // The deck and the raised bed share the existing direct-light sample.
  float blocked = 1.-smoothstep(.14,.42,reflectedLight.directDiffuse.g / max(.01,diffuseColor.g));
#endif
if (uWaterFlags.x > .5) {
  vec3 litWater = outgoingLight;
  float light = max(litWater.r,max(litWater.g,litWater.b));
  vec2 p = vGridW.xz;
  float t = uStreamTime * uWaterFlags.y;
  float footprint = length(fwidth(p));
  float fine = 1.0 - smoothstep(.023, .136, footprint);
  float swellDetail = 1.0 - smoothstep(.068, .34, footprint);
  #ifdef HQ_FRESH_WATER
    // Zero at every vertex stays zero through projection and clipping.
    // Preserve bank normals, depth, current and the complete lip field.
    const float sea = 0.;
  #else
    float sea = vWaterField.z;
  #endif
  float toeCover = 1.;
  float bank = max(abs(vWaterField.x),abs(vWaterField.y));
  // The four-corner wet count is a continuous second estimate of bank
  // proximity. It survives cancellation of opposing normal vectors at a
  // concave corner and prevents a bright triangular facet in each turn.
  float occupancy = smoothstep(.34,.96,vWaterField.w);
  float shore = mix(1.-smoothstep(.08,.97,bank),occupancy,.39*(1.-sea));
  float speed = min(1.,length(vFlow));
  // Two offset advection phases bound texture stretch near a change in current.
  float phase = fract(t * .23);
  vec2 drift = vec2(.066, .117) * t;
  float swell = .5;
  if (swellDetail > 0.) swell = meadowNoise(p*.67 - drift - vFlow * phase);
  if (speed > .001 && swellDetail > 0.) {
    swell = mix(swell,meadowNoise(p*.67 - drift - vFlow * fract(phase+.5)),abs(2.*phase-1.));
  }
  swell = mix(.5,swell,swellDetail);
  float crossWave = .5;
  if (swellDetail > 0. || sea < 1.) crossWave = meadowNoise(p*2.6 + vec2(.22,-.093)*t + swell);
  vec2 grad = vec2(swell-.5,(crossWave-.5)*fine);
  // Oblique wave trains intersect in a sheltered channel. Use the same
  // slope for the sky, displaced bed and passing light under the surface.
  // Fade below pixel scale and before the open sea's longer swell.
  if (sea < .9999 && fine > 0.) {
    float reach = fine * (1.-sea) * (.42+.58*shore);
    vec2 wave = sin(vec2(dot(p,vec2(2.1,5.3)) - 2.86*t + 2.25*swell,
                         dot(p,vec2(-4.36,3.16)) - 1.89*t + 1.63*crossWave));
    grad += vec2(.057*wave.x-.115*wave.y, .162*wave.x+.081*wave.y) * reach;
    rippleSlope = dot(wave,vec2(.67,.33)) * reach;
  }
  vec3 n = normalize(vec3(grad.x*.21, 1., grad.y*.26));
  vec3 eye = normalize(cameraPosition - vGridW);
  float facingSky = 1.-clamp(abs(dot(n,eye)),0.,1.);
  float fresnel = facingSky*facingSky*facingSky;
  vec3 reflection = reflect(-eye,n);
  vec3 sky = mix(vec3(.81,.895,.968), vec3(.135,.445,.78), smoothstep(.045,.86,reflection.y));
  float depth = smoothstep(0.,1.,.56*shore + .25*vWaterField.w + .14 + .29*(swell-.5) + .09*grad.y);
  // Suspended material in a river attenuates blue light. In the clearer
  // sea the longer wavelengths fade faster. Current shortens the path.
  float path = .23 + depth*(1.22-.19*speed);
  vec3 absorption = mix(vec3(1.96,.87,2.62),vec3(3.35,.72,.48),sea);
  vec3 pool = throughWater(litWater,absorption,path);
  vec2 warp = grad * vec2(.32,.16);
  // Retire the nine-site marine caustic as the larger foam takes
  // over. Keep the full gravel and caustic footprint on inland beds.
  float resolve = 1.-smoothstep(.042,mix(.14,.085,sea),footprint);
  // Preserve the moving cell edges through the subsequent depth tint.
  // Reuse these sites for the advancing bubble network instead of
  // running a second nearest-site search in the shore band.
  float lightNet = 0., bubbleNet = 0.;
  if(resolve > 0.) {
    // Fully marine fragments have no river gravel. Skip the four local stones.
    if (sea < .9999) {
      vec2 bottom = p + warp*.21 + vec2(meadowNoise(p*.84),meadowNoise(p*.91+31.))*.48;
      float bed = gravel(bottom*2.71,footprint);
      float shoals = smoothstep(.14,.76,meadowNoise(p*.74+4.11));
      // In still pools, sunlight reaches the shallows in irregular
      // broad patches. Use the shoal mask already sampled for the gravel.
      // The lit patches span several stones. Adjacent banks keep their
      // darker reflected strip even when the centre catches direct sun.
      float sunbed = (.24+.76*shoals)*smoothstep(.19,.86,shore);
      pool += litWater * vec3(.18,.19,.047) * resolve * (1.-sea) * sunbed;
      pool += pool * bed * resolve * (1.-sea) * (.48+1.04*shoals)*(1.-.19*depth);
    }
    // A varying world-space scale stretches cells at river mouths.
    // Fade the caustics at the crossing and take only one sample.
    float lensWeight = resolve*smoothstep(.0,.36,abs(sea-.5));
    // More closely spaced inland lenses give finer filaments without
    // adding a second cell search or disturbing the marine foam net.
    vec2 lensUV = p*mix(1.67,1.72,step(.5,sea)) + warp + .14*vec2(sin(3.7*p.y+t),cos(4.*p.x-t*.83));
    float lensBlur = clamp(footprint * 2.,.0,.2);
    vec4 lens = riverCells(lensUV,t*1.08,lensBlur);
    float junction = (1.-sea) * (1.-smoothstep(.013,.119,lens.w));
    float glow = (1.-smoothstep(.0,.112+lensBlur,lens.y))*.25
      + (1.-smoothstep(.0,.027+lensBlur,lens.y))*.75;
    glow *= .064 / (.064 + lensBlur);
    lightNet = glow*lensWeight*(.15+.85*smoothstep(.18,.74,crossWave));
    bubbleNet = (1.-smoothstep(.025,.105+lensBlur,lens.y))*lensWeight;
    // Break long polygons into narrow filaments with the occasional
    // brighter knot where neighbouring ripples converge.
    float knot = smoothstep(.56,.89,lens.z+.19*grad.x);
    float broad = smoothstep(.19,.76,swell+.24*grad.y);
    // Thin green filaments flicker on the shaded bed. Leave broader
    // shafts of light to the wave crests, especially on the open sea.
    pool += litWater*vec3(.29,.23,.084)*lightNet*(.21+.69*knot+.49*broad);
    float flash = junction * glow * lensWeight * (.51+.49*broad);
    pool += vec3(.38,.463,.212)*flash*light;
    float focus = lightNet*smoothstep(.53,.84,crossWave+.15*swell);
    pool += vec3(.23,.22,.126)*focus*focus*(1.-sea)*light;
  }
  pool *= 1.+.274*rippleSlope;
  pool += (swell-.5)*litWater*vec3(.064,.1,.045);
  // Carry only broad transmitted light beyond the gravel cutoff.
  // Reuse the filtered swell so foreshortened upper pools keep some
  // bed relief without a second sample or distant caustic shimmer.
  pool += litWater*vec3(.11,.15,.048)*(1.-sea)*shore*(swellDetail-resolve)*smoothstep(.24,.74,swell);
  #ifdef USE_SHADOWMAP
  // Raised pools have a separate, unlit bed. Keep their sides,
  // water line and unresolved footprint on the original path.
  float bedPath = 0.;
  if (sea < 1. && vGridW.y > ${GROUND_SLAB_Y} && dot(normal,viewMatrix[1].xyz) > .9 &&
      swellDetail > 0.) {
    // The bed is the tier below, or the slab for the first pool.
    // Use the terrain height before the decal lift. Approximate
    // overhead entry and refracted exit through the wave normal.
    // Snell: sin^2(thetaWater) = (3/4)^2 * (1 - cos^2(thetaAir)).
    float column = 1.-${WATER_RECESS}-(vGridW.y < 1. ? ${GROUND_SLAB_Y} : 0.);
    float exitScale = inversesqrt(1.-.5625*facingSky*(2.-facingSky));
    // One scalar transmission for the blue bed. Reuse the pool's
    // blue absorption and fade where a ray can meet the bank first.
    bedPath = (1.-sea)*swellDetail*smoothstep(.09,.72,shore)*absorption.b*column*(1.+exitScale);
    // Keep the return path right up to the spill. Only the refracted
    // sun fades early, so no strip of bare bed shows before the curl.
    if (blocked < 1.) {
      float bedWindow = smoothstep(.19,.82,shore)*(1.-smoothstep(.24,.78,vLip));
      float incident = bedWindow*(1.-blocked)*(1.-sea)*swellDetail;
      // The crossing wave is shorter than the swell. Retire it over
      // the last few pixels of its wavelength, before the broad wave.
      float crossing = (crossWave-.5)*(1.-smoothstep(.082,.19,footprint));
      float convergence = smoothstep(.20,.82,swell+.41*crossing+.16*rippleSlope);
      // Adjacent troughs give up part of their flux to the bright folds.
      // Use the same absorption as the pool, with a path to the next
      // tier and back. Only the existing, filtered lenses give glints.
      vec3 beam = throughWater(reflectedLight.directDiffuse,absorption,1.-${WATER_RECESS});
      pool *= 1.-.32*incident*(1.-convergence);
      pool += beam*incident*(.10+1.02*convergence+1.58*lightNet);
    }
  }
  #endif
  float recess = 0., bedRecess = 0.;
  float lip = vLip*uWaterFlags.z*smoothstep(.08,.66,speed);
  // At a flush pour into ground-level water, the neighbouring jet
  // can start a quarter cell upstream. Its rim then ends against the
  // long top face partway through that face's linear lip ramp. Match
  // the shorter ramp along the shared edge and ease back before the
  // cell centre. A neighbouring grid line must not repeat the effect.
  if (vLipNotch > .4 && lip > 0.) {
    vec2 edge = abs(fract(p+uGridOff)-.5);
    float across = dot(edge,abs(vFlow.yx));
    float notch = smoothstep(.4,.56,vLipNotch)*(1.-smoothstep(.0,.4,across));
    lip = min(1.,lip/(1.-${WATER_RECESS}*notch));
  }
  // No bank or spill contribution on open sea. Preserve the full
  // interpolation where a river meets it, including coastal falls.
  if (sea < .99999 || lip > 0.) {
    // Cool, broken silhouettes of the bank at glancing angles. This is a
    // directional tint, with no dependency on a second scene render.
    float facing = max(0.,dot(vWaterField.xy,reflection.xz));
    // Concentrate the reflected bank under the turf overhang. Remap
    // only inland water, leaving the shore-depth estimate and sea untouched.
    float overhang = shore + (.84+.68*(1.-shore))*shore*(1.-shore)*(1.-sea);
    // The path to the bed is independent of which bank the eye sees.
    bedRecess = (1.-smoothstep(.28,.59,overhang+.19*grad.y)) * (1.-sea);
    // A right angle has two half-strength dry components. Recover
    // the missing shade in the closed corner. As the field opens
    // into the river, fade the second bank to zero. Otherwise a
    // one-sided tip casts two shadows even in fully exposed water.
    // Cast the turf's reflection farther on shallow, bank-facing rays.
    // Its width follows the same wave normal as the sky reflection.
    float turnShade = min(abs(vWaterField.x),abs(vWaterField.y))*(.61-.61*occupancy);
    float grazing = smoothstep(-.19,.61,facing-.61*reflection.y);
    float reach = (grazing-.39)*1.32*bank*overhang*(1.-overhang);
    float bankView = uWaterFlags.w*swellDetail*(1.-sea)*(1.-smoothstep(.13,.54,vLip));
    overhang = clamp(overhang-bankView*(turnShade+reach),0.,1.);
    float shadeBank = (1.-smoothstep(.17,.93,overhang-.32*grad.x-.18*grad.y));
    recess = (1.-smoothstep(.28,.59,overhang+.19*grad.y)) * (1.-sea);
    pool *= 1. - vec3(.21,.24,.12) * recess * (.64+.69*swell);
    pool *= 1. - (vec3(.275,.486,.349) + .21 * facing * uWaterFlags.w) * shadeBank * (1.-sea);
    // The lip darkens gradually beneath the last few centimetres of
    // running water. A warmer sliver of submerged bank precedes the curl.
    // A one-cell pool can spill over opposite edges. Every vertex then
    // carries the lip mask but the two signed flows cancel. Leave the
    // bed and refracted lenses visible across those narrow pools.
    if (lip > 0.) {
      float arcLine = lip + (.148*grad.x+.093*grad.y)*lip;
      float approaching = smoothstep(.62,.89,arcLine) * (1.-smoothstep(.89,1.,arcLine));
      float streak = smoothstep(.39,.78,crossWave+.26*grad.x);
      float rimLight = 1.-smoothstep(.026,.173,abs(arcLine-.776));
      float curlShadow = smoothstep(.58,1.,arcLine);
      pool *= 1.-vec3(.25,.38,.14)*curlShadow;
      pool = mix(pool,light*vec3(.275,.166,.063),rimLight*(.13+.25*swell)*(.42+.58*streak));
      pool += vec3(.032,.058,.025)*approaching*streak*fine*light;
    }
    // A narrow warm reflection against the exposed earth. The changing
    // width follows the water normals rather than the grid tessellation.
    float undercut = 1.-smoothstep(.015,.28,overhang+.12*grad.y+.16*grad.x);
    float siltLip = 1.-smoothstep(.14,.574,overhang+.196*grad.y+.161*grad.x);
    vec3 earthRim = mix(vec3(.071,.057,.016),vec3(.201,.123,.037),swell);
    pool = mix(pool,light*earthRim, (1.-sea)*max(undercut*(.64+.25*swell),.57*siltLip));
    float vein = smoothstep(.27,.454,shore)*(1.-smoothstep(.454,.543,shore));
    pool += vec3(.087,.052,.012)*vein*(1.-sea)*smoothstep(.42,.77,crossWave)*light;
    // Silt sits in the narrow shadow of the undercut. Increase opacity
    // there so the pale, submerged wall cannot wash out the soil colour.
    pool *= 1.-vec3(.29,.49,.50)*recess;
  }
  float sun = smoothstep(.956,1.,dot(reflection,normalize(vec3(${daylight.direction.join(',')}))));
  // Both glint and the inland foam fade completely beyond the fine footprint.
  float glint = 0., foam = 0.;
  if (fine > 0.) {
    float ripple = sin(p.y*12.8+sin(p.x*5.1+t*.85)+swell*7.+crossWave*1.7-t*1.25);
    // Break inland glints into short, advecting filaments. A quiet
    // surface does not need a fall or a wind field to reflect a ripple.
    glint = smoothstep(.827+.078*sea,.997,ripple)*smoothstep(.51+.075*sea,.81,crossWave+.18*rippleSlope);
    glint += .74*smoothstep(.58,.94,rippleSlope)*smoothstep(.25,.69,crossWave+.11*ripple);
    glint *= .41 + .59*smoothstep(.22,.73,swell);
    foam = 1.-smoothstep(.008,.112,shore + .105*(crossWave-.48));
    foam *= (.14+.43*speed) * smoothstep(.36,.81,swell+.25*ripple+.32*(crossWave-.5)) * fine;
  }
  #if defined(COAST_FIELD) && !defined(HQ_FRESH_WATER)
  // River cells never sample the five shelf taps or overlay ocean waves.
  // Where rivers meet sea, the interpolated weight still blends both.
  if (sea > 0.) {
    // The open sea and the saved rectangle share a single world-space shelf.
    float nearBeach = coastDistance(p);
    // Long crossing waves still resolve at a shallow angle after the
    // fine caustics disappear. Keep their phase in world space across
    // the editable sheet and the outer strips. Leave the wet toe alone.
    float windFold = 0.;
    #if NUM_DIR_LIGHTS > 0
      if (uSceneStyle.x > .5 && uSceneStyle.y < .5 && directionalLights[0].color.g > 2.20 &&
          footprint > .046 && footprint < .86 && nearBeach > .85) {
        float band = smoothstep(.046,.12,footprint)*(1.-smoothstep(.31,.86,footprint))
                   * smoothstep(.85,1.65,nearBeach)*sea;
        float rise = sin(dot(p,vec2(1.27,1.83))-.93*t+.84*grad.x);
        float crossWind = sin(dot(p,vec2(-2.39,.94))-.68*t-1.06*grad.x+.52*rise);
        windFold = band*(.54*rise+.46*crossWind);
        // The face turning away from the horizon admits more of the
        // existing water colour. The reflection switch still owns the sky.
        fresnel *= 1.-(.43*band-.39*windFold);
      }
    #endif
    // Beyond the last sand bar the shelf colour, window and surf
    // weights are identically zero. This includes mixed river mouths:
    // |grad| <= (.672,.743), arc = nearBeach, so even the minimum
    // shoal is 11.8 - 1.30*.672 - .47*.743 > 10.4. Keep deep water,
    // animated lenses, reflection and opacity on their normal path.
    if (nearBeach >= 11.8) {
      foam *= 1.-sea;
    } else {
      // The rolled sand passes through the sheet between .35 and .5
      // cells offshore. Reveal its matching wet foam through the last
      // fraction of a cell, then regain opacity before the deep shelf.
      float crossing = nearBeach+.052*grad.x+.039*grad.y;
      toeCover = mix(1.,.045+.955*smoothstep(.48,.85,crossing),sea);
      // Carry the wave front around a promontory, letting the retreating
      // film follow the underlying slope instead of cutting a straight line.
      vec2 trace = vec2(.74,.48);
      float arc = nearBeach;
      if (nearBeach < 9.) {
        float rounded = .25*(coastDistance(p+trace)+coastDistance(p-trace)
          +coastDistance(p+vec2(trace.y,-trace.x))+coastDistance(p-vec2(trace.y,-trace.x)));
        arc = mix(rounded,nearBeach,smoothstep(7.6,9.,nearBeach));
      }
      float coast = max(0.,mix(nearBeach,arc,.53)+.22*grad.x+.09*grad.y);
      float shoal = max(0.,coast + 1.08*grad.x + .38*grad.y);
      float shelf = 1.-smoothstep(2.8,10.4,shoal);
      float shelfDepth = smoothstep(.36,3.52,shoal);
      // A short path above exposed yellow sand returns less blue. Beyond
      // the break the shelf takes on the absorption of the open water.
      vec3 sandReturn = mix(vec3(1.,.96,.42),vec3(1.),shelfDepth);
      vec3 lagoon = throughWater(litWater*sandReturn,absorption,.085+.78*shelfDepth);
      lagoon += litWater*vec3(.39,.29,.16)*grad.x;
      pool = mix(pool,lagoon,sea*shelf*.86);
      // The shallows carry the warm colour of the sloping sand, broken by
      // caustic ripples. Keep a moving gap between the swash and the next crest.
      float shallows = 1.-smoothstep(.28,1.74,coast+.33*grad.x+.24*grad.y);
      vec3 tidal = litWater * vec3(.76,.68,.32)*(.57+.36*swell);
      pool = mix(pool,tidal,sea*shallows*.87);
      // Emerald shelf above the sand. Transmitted light should be strongest
      // beyond the silty swash, and fall away in deep blue water.
      float windowLight = sea * smoothstep(.48,1.7,shoal) * (1.-smoothstep(4.,8.,shoal));
      float sunWindow = smoothstep(.15,.89,swell+.23*grad.y);
      vec3 aquamarine = throughWater(litWater,vec3(3.7,.83,1.28),.82-.48*sunWindow);
      // Darker glass between the moving caustics gives each shallow
      // sand bar a visible submerged edge before the next breaker.
      pool = mix(pool,aquamarine,.83*windowLight);
      // Shallow emerald glass against the blue outside the breakers.
      // Share the depth field with the sea strips at the edge of the map.
      pool *= 1. - vec3(.31,.09,.04)*windowLight;
      pool *= 1.-vec3(.26,.17,.12)*windowLight*(1.-smoothstep(.21,.69,swell+.26*grad.y));
      pool += litWater*vec3(.4,.38,.17)*lightNet*windowLight*(.37+.63*smoothstep(1.1,2.8,coast))
        * (.31+.97*smoothstep(.22,.74,swell+.42*grad.y));
      // Outside the furthest crest and its wake all terms below vanish.
      // Keep the low-frequency swell and sky reflections in open water.
      float coastDetail = 1.-smoothstep(.16,.42,footprint);
      if (coast < 6.4 && coastDetail > 0.) {
        // Angled broken waves roll ashore. Suppress details smaller than a pixel.
        float crossSea = dot(p,vec2(.62,-.45)) + 1.68*grad.x;
        float bore = coast*3.34 + t*2.14 + crossSea;
        // The returning edge slides the other way along the shore.
        // Its short crests lean with it, independently of the outer bow.
        float ebb = sin(.81*crossSea-.84*t);
        float crest = .5+.5*cos(bore+.44*ebb);
        float travel = 1.14+.53*sin(t*1.45 + crossSea*.71)+.63*grad.x+.23*grad.y;
        float aa = min(.21,.68*footprint);
        float wash = 1.-smoothstep(travel-.37-aa,travel+.14+aa,coast);
        float backwash = 1.-smoothstep(.05,.22+aa,abs(coast-travel));
        float breaker = smoothstep(.89,.998,crest)*smoothstep(.31,.78,crossWave+.4*grad.x);
        float lace = smoothstep(.24,.69,crossWave+.31*grad.x);
        float surf = .089*wash + (.22+.56*lace)*backwash + .57*breaker*(1.-smoothstep(1.2,5.1,coast));
        float rimWidth = .23 + .31*lace;
        float band = smoothstep(.18,.63,coast) * (1.-smoothstep(1.08,3.28,coast));
        float sheet = 1.-smoothstep(.012,.125+aa,abs(coast-travel+.19*grad.y));
        float froth = bubbleNet * band * (.045 + .21*lace + .072*crest);
        // Break reflected light at the crest, keeping foam in connected
        // patches and exposing turquoise windows between wave sets.
        surf = max(surf,(.51+.34*lace)*sheet) + froth;
        surf *= .38+.62*smoothstep(.17,.66,swell+.26*grad.y);
        surf *= smoothstep(.19,.51+rimWidth,coast+.21*grad.x);
        float group = smoothstep(.031,.086,footprint);
        // A distinct offshore breaker, separated from the foam and the
        // refracted grid on the bottom by an unbroken strip of teal.
        float direction = dot(p,vec2(.51,-.38));
        // Let a broad roller fold towards the sand. The leading edge is
        // smooth. Water drains out through holes in the rear of the crest.
        // Its long arc still reads when individual foam cells are subpixel.
        float bow = sin(direction*.71+.67*t);
        // Lean the two longer arcs around corners using the same four
        // shelf taps. The actual toe and optical depth stay on the mesh.
        float waveCoast = mix(coast,arc,.26);
        float rake = sin(direction*1.53-1.23*t+.54*bow);
        // Advance the windward sections of the curl and expose more
        // air there. The returning film and the dry edge keep their phase.
        float fold = windFold*smoothstep(1.48,2.42,nearBeach);
        float swellFront = waveCoast-3.92+.69*bow+.23*rake+.39*grad.x+.41*fold;
        float signedGap = swellFront+.46*sin(.93*t+direction*.43);
        float gap = abs(signedGap);
        // The trough still carries some white water from the last curl.
        float crestLight = smoothstep(.07,.72,.45+.20*bow+.33*rake+.40*grad.x+.21*grad.y
                                      +fold*(.43+.19*fold));

        // Thicken the landward lip where the crest catches up to the
        // cross swell. Reuse the filtered swell for quiet, tapering ends.
        float curlWidth = .66+.77*crestLight+.19*grad.x;
        float waveTip = 1.-smoothstep((.074+.051*group)*curlWidth,(.314+.125*group)*curlWidth+aa,gap);
        float wake = smoothstep(-.19,.14,signedGap)*(1.-smoothstep(.15,.845+aa,signedGap));
        float bubbles = mix(.11+.32*lace,.65,bubbleNet);
        // A narrowing line between adjacent returning tongues.
        float shoreLip = waveCoast-.78-.28*ebb-.32*grad.y;
        float ribbonWidth = .49+.72*lace+.17*ebb;
        float ribbon = 1.-smoothstep(.085*ribbonWidth,.31*ribbonWidth+aa,abs(shoreLip));
        // Individual cells submerge under the pixel footprint well before
        // the unions of bubbles behind the roller. Carry the same warped
        // sea foam as the beach, at a coarser physical scale. The material
        // only needs these forks within two cells of the travelling lips.
        float apron = max(1.-smoothstep(.27,1.67,abs(shoreLip-.24)),
                          1.-smoothstep(.21,1.52,abs(signedGap-.35)));
        float raft = 0.;
        if (group > 0. && (nearBeach < 1.48 || apron > 0.)) raft = group*foamRaft(p,t,footprint);
        // Water drains through the face of an offshore curl where the
        // counter-current pulls the bubbles apart. Keep the cell walls
        // bright and thin the margins first. Use the same tip coverage
        // in the distant glint so it cannot refill the openings.
        float counter = smoothstep(-.56,.78,ebb-.42*grad.x);
        float drain = smoothstep(1.48,2.42,nearBeach)*swellDetail
          * (.23+.57*counter)*(1.-max(raft,bubbleNet));
        waveTip *= 1.-drain*(1.-.29*waveTip);
        float breakerFoam = max(.95*waveTip,wake*bubbles)*(.13+.87*crestLight);
        // The outermost fork ends before 1.48, even with maximum
        // gradient and blur: .641+.09+.35+.082*.743+.107+.21 < 1.46.
        if (nearBeach < 1.48) {
          float lapping = 1.-smoothstep(.031,.25+aa,abs(nearBeach-.39-.28*grad.x-.12*grad.y));
          float filmEdge = swashLine(p,t);
          float trail = 1.-smoothstep(.032,.18+aa,abs(nearBeach-filmEdge));
          float forkEdge = nearBeach-filmEdge-.09-swashFork(p,t)+.082*grad.y;
          float forkTrail = 1.-smoothstep(.016,.107+aa,abs(forkEdge));
          float fringe = max(trail*.61,forkTrail*(.33+.42*lace));
          surf += max(fringe,lapping*(.17+.33*lace)*wash);
          // Interleave arcs, keeping dark openings at the first crest.
          float rim = 1.-smoothstep(.54,1.48,nearBeach);
          float recoil = max(raft,coastFroth(p,t,footprint)*(1.-.34*group));
          float threads = max(recoil*(.79+.23*lace),bubbleNet*(.31+.39*lace));
          surf *= 1.-.73*rim*(1.-threads);
          surf = max(surf,rim*(threads+.105*lapping));
          // Use precisely the same cells as the exposed sand at contact.
          // Ease back into the larger breakers beyond the submerged toe.
          surf = mix(.91*recoil,surf,smoothstep(.41,.92,nearBeach));
        }
        float shoreFoam = max(surf,(.21+.28*group+.34*lace)*ribbon) + .17*band*(1.-lace)*wash;
        // Concentrate the bubbles on the receding side of the curl.
        // In open water leave darker glass between the two white lips.
        float wakeMask = max(.82*ribbon + .31*wash, wake);
        float forks = raft*apron*(.43+.38*lace)*(.34+.66*wakeMask);
        float front = max(max(shoreFoam,breakerFoam),forks);
        // Keep windows between breaking sections after fine cells
        // fade. Taper the farthest wake before the 6.4-cell cutoff.
        float rolling = 1.-smoothstep(4.8,6.35,coast);
        front += group*(1.-front)*(.26*ribbon+.37*waveTip*crestLight);
        front *= rolling;
        // Do this last. At the sand intersection only the shared foam
        // may contribute, or the brighter lip ends on a straight mesh edge.
        surf = mix(surf,front,smoothstep(.56,1.08,nearBeach));
        pool *= 1.-sea*vec3(.26,.21,.14)*(1.-smoothstep(.11,.71,abs(signedGap+.39)));
        seaSpray = sea*coastDetail*rolling;
        // A window of clear green between wave fronts. Reserve this
        // correction for the diffuse shallows viewed through low mist.
        pool *= 1. + vec3(-.41,.15,-.095)*seaSpray*group*smoothstep(.37,1.31,coast);
        foam = mix(foam,clamp(surf,0.,1.)*coastDetail,sea);
      } else foam *= 1.-sea;
    }
  }
  #endif
  // Wet soil under an overhang sees little sky. Carry that mask
  // through the specular term too, especially when facing the sun.
  float openSky = 1.-.96*recess;
  pool = mix(pool,sky*light,(.014+.28*fresnel)*uWaterFlags.w*openSky);
  // An inland channel is often viewed along the sun. Preserve the bed
  // instead of painting a broad white patch over the near half. Light
  // breaks into small travelling crests while the sea keeps its long path.
  float glitter = sun * mix(.068 + .142*smoothstep(.59,.94,crossWave), .39, sea);
  pool += vec3(.94,.915,.74) * (glint*(.205-.095*sea)*fine + glitter*uWaterFlags.w*swellDetail)*openSky*light;
  // Follow the same arrival time on both sides of a bucket seam.
  // One travelling crest, a cooler trough, then isolated foam remnants.
  // The pool's filtered swell, glints and cell network break up the wave.
  if (vWake > 0. && uWaterFlags.z > .5 && swellDetail > 0. && sea < 1. &&
      dot(normal,viewMatrix[1].xyz) > .9) {
    float run = ${WAKE_RADIUS} - ${WAKE_RADIUS+1}*vWake;
    float envelope = (1.-smoothstep(.38,${WAKE_RADIUS},run))*swellDetail*(1.-sea)
                   * (.32+.68*smoothstep(.03,.72,shore))*(1.-smoothstep(.38,.79,vLip));
    float cycle = 1.13*run-.8*t+.36*vGridW.y+.22*(swell-.5)+.17*(crossWave-.5)+.127*rippleSlope;
    float gap = abs(fract(cycle+.5)-.5);
    float blur = min(.21,.73*footprint);
    // At close range let the crest spread and break into patches.
    // Keep the original travelling contrast once the rows blend together.
    float nearby = 1.-smoothstep(.036,.088,footprint);
    float crest = (1.-smoothstep(.014,.144+blur+.045*nearby,gap))*.14/(.14+blur);
    float breaks = smoothstep(.27,.73,crossWave+.21*rippleSlope+.13*swell);
    float trough = smoothstep(.10,.34,gap);
    float air = (1.-smoothstep(.18,1.6,run))*(.46+.54*breaks);
    float spent = nearby*smoothstep(.24,2.14,run);
    pool *= 1.-vec3(.24,.36,.17)*trough*envelope*(1.-.28*nearby-.36*spent);
    pool += light*vec3(.019,.087,.135)*air*envelope;
    float rim = crest*mix(.091+.43*breaks,.018+.238*breaks*breaks,nearby);
    float lace = bubbleNet*air*(.08+.21*breaks)*(1.-.53*nearby);
    foam = max(foam,max(rim,lace)*envelope*(1.-.79*spent));
  }
  outgoingLight = mix(pool,light*vec3(.85,1.,.94),foam*(.87-.055*sea));
  float layers = 1.65*path + 3.2*bedRecess + 5.*foam;
  #ifdef USE_SHADOWMAP
  // Multiply the two transmission factors before the existing
  // opacityGain. The crown and spray still take over downstream.
  layers += bedPath*(1.+waterOpacity*layers);
  #endif
  // Looking downstream, a ray through the headwater can miss the bed
  // before reaching the lip. On a recessed ledge both the water depth
  // and the run from the previous vertex are .75 cells, so the projected
  // gap in lip coordinates is the outgoing slope of the viewing ray.
  // Bound the estimate at grazing angles and preserve opposed currents.
  float carry = 0.;
  if (lip > .32 && speed > .37) {
    float gap = clamp(-dot(eye.xz,vFlow)/max(.25,abs(eye.y)),0.,.52);
    carry = smoothstep(.37,.66,speed)*smoothstep(.02,.22,gap)
          * smoothstep(.58-.5*gap,1.-gap,lip);
  }
  if (lip > .74 || carry > 0.) {
    float turn = smoothstep(.82+.09*grad.y,1.,lip);
    #ifdef USE_SHADOWMAP
      #if NUM_DIR_LIGHTS > 0
        // The exposed crown sees direct sun even when the pool is in
        // the bank's shadow. Match its skyward Lambert term in the spray.
        vec3 crownSun = diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI;
        litWater += carry*(crownSun-reflectedLight.directDiffuse);
        light = max(litWater.r,max(litWater.g,litWater.b));
      #endif
    #endif
    outgoingLight = mix(outgoingLight,spillTint(litWater,light,p,t,uWaterFlags.w),max(turn,carry));
    layers = mix(layers,14.,turn);
    // Mix coverage, not path lengths. A long spray path saturates well
    // before the crown colour arrives and paints a dark upstream band.
    // The extra path at the lip combines with (1 + 14*a) multiplicatively.
    if (carry > 0.) {
      float crest = 14.+waterOpacity*(12.+6.*swell)*(1.+14.*waterOpacity);
      // The inverse of the coverage mix below avoids a second alpha path.
      // It stays defined even when the original water opacity is zero.
      float crossTerm = waterOpacity*mix(crest,layers,carry);
      layers = (mix(layers,crest,carry)+waterOpacity*layers*crest)/(1.+crossTerm);
    }
  } else if (vLip*uWaterFlags.z > .5) {
    // Opposed falls can drain a single raised row. Its flow vectors
    // cancel, but oblique rays still traverse spray at the far lip.
    // Without it the bed's far edge cuts across the near shoulder.
    // Keep the bed visible from overhead and retain the moving lenses.
    float overlap = smoothstep(.5,1.,vLip*uWaterFlags.z-lip);
    float crossing = overlap*(1.-smoothstep(.73,.98,abs(eye.y)));
    if (crossing > 0.) {
      vec3 returnLight = spillTint(litWater,light,p,t,uWaterFlags.w);
      outgoingLight = mix(outgoingLight,returnLight,.65*crossing);
      // The second optical path depends on the original water density.
      // Its contribution vanishes quadratically on thin coverage.
      float spray = waterOpacity*crossing*(19.+8.*swell+5.*crossWave);
      layers += spray*(1.+waterOpacity*layers);
    }
  }
  diffuseColor.a *= opacityGain(waterOpacity,layers)*toeCover;
}
`;

const fall = /* glsl */ `
if (uWaterFlags.z > .5) {
  vec3 litWater = outgoingLight;
  float light = max(litWater.r,max(litWater.g,litWater.b));
  float t = uStreamTime * uWaterFlags.y;
  float along = dot(vGridW.xz,vec2(vWaterField.w,-vWaterField.z));
  float fine = 1.-smoothstep(.04,.18,fwidth(along));
  float h = vWaterField.y;
  // Use the lip height and downstream position to de-correlate successive drops.
  // Neighbouring sheets at the same drop still meet without a phase seam.
  float past = vPulse.y;
  // Advect across a stepped lip in world space. The lip coordinate
  // jumps at a recessed edge, whereas neighbouring points on the
  // curtain share both the same headwater height and flow direction.
  float summit = vGridW.y+h;
  float downstream = dot(vGridW.xz,vWaterField.zw);
  float offset = summit*1.71 + downstream*.146;
  float spacing = fract(summit*.381966+.321);
  // Each streamline carries a distinct discharge. Fix its phase to
  // the lip so the forward arc cannot stretch a streak across a seam.
  float surge = smoothstep(.14,.88,vPulse.x);
  float descent = sqrt(max(0.,h)+.041);
  float stream = descent * (4.14+1.17*spacing) + past*.63 - t*3.9 + offset;
  float ribbon = meadowNoise(vec2(along*1.28 + offset*2.54, offset*1.4));
  float shear = .14*sin(2.7*along+offset*5.) * min(1.,h);
  float curtain = meadowNoise(vec2((along+shear)*3.65+offset,stream*.44));
  // Blend two advection speeds, avoiding a transverse phase gradient
  // that grows unbounded with time. Thin highlights elongate as they fall.
  float strand = (along+.36*shear)*(10.+7.3*spacing) + .69*curtain + offset*4.;
  float thread = meadowNoise(vec2(strand,(stream+.82*t)*.86));
  float rapid = meadowNoise(vec2(strand*1.53+.43*thread,(stream-.92*t)*1.13));
  thread = mix(thread,rapid,surge*.68);
  // Entrained air climbs into each jet in rounded, uneven pockets.
  // Even the thinner jets have a short blue return at the contact.
  // Use a world distance from the bed so tall drops do not stretch it.
  float pocket = .5+.5*sin(along*3.52+offset*1.73+.62*sin(t*2.22+offset));
  float scallop = .5+.5*cos(along*20.3+offset+.83*curtain+2.15*pocket);
  // A narrow aerated eddy follows the seam between unequal jets.
  // The excess spray goes to zero on both sides of the joining ribbon.
  float foldMix = max(0.,4.*(vPulse.z-1.)*(2.-vPulse.z));
  // Thicken the rolling return on both sides of a step. At the
  // connector itself keep the jet boundaries as bright as its centre.
  float rim = smoothstep(.0,.95,vPulse.w);
  float sheetSeed = .5+.5*sin(summit*3.67+downstream*.27);
  // Vary entrainment with the local discharge. A short pale return
  // still covers the physical impact on either side of a step.
  float rise = .046+(.128+.081*sheetSeed)*surge+.064*scallop*fine+.028*thread
    +.092*foldMix+rim*(.085+.067*pocket);
  float foot = 1.-smoothstep(.0,rise+.047+.049*pocket,vWaterField.x);
  float air = 1.-smoothstep(.018,rise+.178*surge,vWaterField.x);
  // Follow the rolling shoulder, not a line at constant drop. Strong
  // jets carry the sky glint farther out before it turns down the sheet.
  float ridge = h+.29*past-(.036+.08*surge+.041*ribbon+.021*(thread-.5));
  float crest = 1.-smoothstep(.009,.045,abs(ridge));
  float jet = smoothstep(.39,.78,ribbon*.31+curtain*.25+.44*surge+.15*(sheetSeed-.5));
  float veins = smoothstep(.53,.87,thread+.19*curtain) * fine;
  float white = veins * (.044+.117*jet) * smoothstep(.0,.37,h);
  // Even at low discharge the curtain covers the bright upper basin.
  // Darken the rounded crest above the pockets of reflected foam.
  // The lip reflects the pool above it. Let fast ribbons curl over
  // the edge before their neighbours instead of drawing a black rule.
  float bend = smoothstep(.01,.14+.097*surge,h+.29*past);
  float path = mix(1.07-.18*ribbon,1.34-.54*jet,bend);
  vec3 sheet = throughWater(litWater,vec3(2.74,1.03,1.42),path);
  // Let broad translucent folds run through the quieter sections of a fall.
  float folds = smoothstep(.36,.77,curtain+.21*ribbon);
  // A broad fold travels with the curtain under the thin threads. Use
  // the existing two advection speeds for a broken, accelerating edge.
  float braid = smoothstep(.36,.77,.48*curtain+.36*thread+.16*rapid);
  sheet *= .73+.26*folds+.21*surge;
  sheet *= 1.+(.66*braid-.31)*bend*(1.-air)*(.49+.51*fine);
  // Break the white highlight across the crown where the water curls.
  float curl = smoothstep(.29,.83,.43*ribbon+.57*surge+.26*(thread-.5));
  float silk = smoothstep(.47,.92,.72*rapid+.28*thread) * fine;
  float froth = white+.034*jet*folds+silk*(.018+.056*surge)*bend;
  // The same fast rim can span two lips with different travel times.
  // Let its broad, world-space reflection scatter the sharp threads
  // until the rolling return takes over. Interior streaks stay intact.
  float scatter = .86*rim*surge*(1.-smoothstep(.09,.27,air));
  froth = mix(froth,(.03+.065*ribbon)*bend,scatter);
  froth += foldMix*(.029+.141*silk)*bend;
  froth += .135*braid*veins*bend*(1.-scatter)*(.39+.61*surge);
  sheet *= .82+.23*sheetSeed+.17*curtain;
  sheet = mix(sheet,light*vec3(.63,.928,1.08),froth);
  // A recessed jet is swept forward to meet its neighbour. Where it
  // runs beyond a free jet, carry diffuse spray through that fold into
  // the gaps between the bright threads. Leave the landing untouched.
  if (rim > 0. && air < .28 && froth < .08) {
    // The outer spray follows a broad free trajectory, using the
    // same softened descent as the flowing highlights.
    float freeRun = .04+.49*(.11+.204*vPulse.x)+.67*(.06+.626*vPulse.x)*descent;
    float swept = smoothstep(.005,.081,past-freeRun);
    float gaps = (1.-smoothstep(.025,.08,froth))*(1.-smoothstep(.06,.28,air));
    float mist = .39*rim*surge*swept;
    // Near the crown the softened descent overestimates the reach of a
    // short free jet. Bound it with the actual fall distance instead.
    // The spray field can lift the landing by at most one recess.
    if (h < .186) {
      float drop = max(0., h+vWaterField.x+${WATER_RECESS});
      float crown = .04+min(.49,.46*sqrt(drop))*(.11+.204*vPulse.x);
      // On the six arc segments, the largest free throw per sqrt(h)
      // occurs at the first nonzero sample of the fastest jet.
      float reach = crown+.68*(.06+.626*vPulse.x)*sqrt(max(0.,h));
      float shoulder = smoothstep(.005,.049,past-reach)*(1.-smoothstep(.086,.186,h));
      mist = mix(mist,.68*rim*surge,shoulder);
    }
    air += mist*gaps*(1.-air);
  }
  // A translucent backing lies behind the brighter, scalloped fronts.
  sheet = mix(sheet,litWater*vec3(.43,.75,.73),air*(.36+.29*pocket));
  float bubbles = foot*mix(.55+.24*scallop*fine+.21*surge,.86+.11*scallop,rim);
  // Let bright streaks descend into the recirculating air, without
  // opening a gap at the actual landing or at a connecting panel.
  bubbles += .38*air*(1.-bubbles)*braid*(.36+.64*scallop*fine);
  outgoingLight = mix(sheet,light*vec3(.625,.988,1.22),bubbles);
  float layers = 4. + 6.*jet + 9.*foot;
  // Light from behind the falling sheet also passes through the spray
  // between it and the ledge. A single path showed the straight upstream
  // bed through the middle of the curtain. Combine the two transmission
  // factors before opacityGain: (1+a*layers)*(1+a*spray). Thin water
  // entrains less spray, so the extra attenuation vanishes as a².
  float spray = waterOpacity*(11. + 5.*surge + 2.*folds);
  layers += spray*(1. + waterOpacity*layers);
  // Match the pool tint at the seam. Fast ribbons carry its tint
  // farther downstream before breaking into the vertical strands.
  float span = past + .87*h;
  if (span < .275) {
    float turn = smoothstep(.0,.125+.087*surge+.063*curl,span);
    outgoingLight = mix(spillTint(litWater,light,vGridW.xz,t,uWaterFlags.w),outgoingLight,turn);
    layers = mix(14.,layers,turn);
  }
  diffuseColor.a *= opacityGain(waterOpacity,layers);
  float glint = smoothstep(.42,.79,.36*rapid+.31*curtain+.24*thread+.09*surge);
  outgoingLight += light*vec3(.153,.312,.37)*crest*glint*fine*uWaterFlags.w*smoothstep(.0,.112,span);
}
`;
