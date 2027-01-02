import * as THREE from 'three';
import { waterSurfaceY } from '../geometry/coords';
import { fallPulse, landingOffset } from '../geometry/terrain/fall-profile';
import type { FallSheet } from '../geometry/terrain/terrain-water';

/** Merge every landing in a bucket. Local coordinates encode either the foam strip or the
 * two corners of a camera-facing drop. No per-frame CPU particle uploads. */
export function splashGeometry(sheets: readonly FallSheet[]): THREE.BufferGeometry {
  const positions: number[] = [], properties: number[] = [], normals: number[] = [], index: number[] = [];
  const pulses: number[] = [];
  for (const { a, b, out, landing, top, source, foot, rims } of sheets) {
    const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const count = Math.ceil(span * 10);
    // A plunge into the basal pool can carry aerated water farther than
    // a perched spillway. Use the same head and jet at shared vertices,
    // including the two sides of a bucket boundary.
    const head = Math.min(1.5, Math.sqrt(top - landing));
    const spread = landing <= waterSurfaceY(0) + .001 ? .82 : .42;
    // The falling sheet lands forward of the lip, even on a quiet jet.
    // Store the actual landing as a fraction of this strip in its unused
    // phase slot. A band measured only from the lip can hide behind the sheet.
    const lip = a[0]*out[0]+a[1]*out[1];
    const pulseAt = (u: number) => fallPulse((a[0]+(b[0]-a[0])*u)*out[1] -
      (a[1]+(b[1]-a[1])*u)*out[0],source ?? lip,top);
    const quad = (kind: number, phase: number, left: number, right: number, bank?: 0 | 1) => {
      const start = positions.length / 3;
      for (let j = 0; j < 4; j++) {
        const x = j === 1 || j === 2 ? 1 : 0, y = j > 1 ? 1 : 0;
        const u = x ? right : left;
        const rim = Math.max(0, rims?.[0] ? 1-u*4 : 0, rims?.[1] ? 4*u-3 : 0);
        const pulse = Math.max(pulseAt(u), .68*rim);
        let sx = a[0] + (b[0]-a[0])*u, sz = a[1] + (b[1]-a[1])*u;
        let strike = landingOffset(top - landing,pulse);
        if (foot) {
          // Use the same piecewise-linear footprint for the rolling
          // front and its spray. At a bank both width and throw shrink.
          const q = u*(foot.length-1), lo = foot[Math.floor(q)]!, hi = foot[Math.ceil(q)]!;
          const fx = lo[0]+(hi[0]-lo[0])*(q%1), fz = lo[1]+(hi[1]-lo[1])*(q%1);
          strike = fx*out[0] + fz*out[1] - lip;
          // The bank end of the feather reaches the original water
          // boundary, while its other end shares the actual jet foot.
          if (x !== bank) {
            sx = fx-out[0]*strike;
            sz = fz-out[1]*strike;
          }
        }
        const reach = Math.min(1.64, strike + .34 + head * spread * (.38 + .62*pulse));
        const forward = kind ? strike + .023 + .083*phase : y * reach;
        positions.push(sx + out[0]*forward, landing+.017, sz + out[1]*forward);
        properties.push(bank === undefined ? x : x === bank ? -1 : 0,y,kind ? phase : strike / reach,kind);
        pulses.push(pulse);
        // Carry the strip length in its cardinal direction. Particles
        // only use the direction and keep the unit vector.
        const length = kind ? 1 : reach;
        normals.push(out[0]*length,out[1]*length);
      }
      index.push(start,start+1,start+2,start,start+2,start+3);
    };
    // Match the four columns of the curved sheet, then give the high discharge
    // areas clusters of raised foam lobes in the same draw as the spray.
    for (let i = 0; i < 4; i++) quad(0,0,i/4,(i+1)/4);
    // A closed bank tucks the last jet inward. Extend its foam into
    // the vacated sliver. A stepped join differs only downstream, so
    // its two impact heights never pick up a second strip here.
    if (foot) {
      const lateral = (p: typeof a, q: typeof a) =>
        (p[0]-q[0])*out[1] - (p[1]-q[1])*out[0];
      if (Math.abs(lateral(a,foot[0]!)) > 1e-5) quad(0,0,0,0,0);
      if (Math.abs(lateral(b,foot[foot.length-1]!)) > 1e-5) quad(0,0,1,1,1);
    }
    for (let i = 1; i <= count; i++) {
      const seed = Math.sin(i * 13.57 + a[0] * 71.81 + a[1] * 48.53) * 3917.41;
      const phase = seed - Math.floor(seed);
      const u = (i - .82 + phase * .64) / count;
      // Reuse the outermost spray quad as a rolling pocket where
      // unequal jets meet or the stream curls back against the bank.
      if (i === 1 && rims?.[0]) quad(3,phase,0,0);
      else if (i === count && rims?.[1]) quad(3,phase,1,1);
      else {
        quad(i % 3 ? 1 : 2,phase,u,u);
        if (i % 2 && pulseAt(u) > .4) quad(3,phase,u,u);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('aPulse',new THREE.Float32BufferAttribute(pulses,1));
  geo.setAttribute('aDrop',new THREE.Float32BufferAttribute(properties,4));
  geo.setAttribute('aDirection',new THREE.Float32BufferAttribute(normals,2));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius += .95;
  return geo;
}

export function splashMaterial(time: THREE.IUniform<number>, flags: THREE.IUniform<THREE.Vector4>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uStreamTime: time, uWaterFlags: flags },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      attribute vec4 aDrop;
      attribute float aPulse;
      attribute vec2 aDirection;
      uniform float uStreamTime;
      uniform vec4 uWaterFlags;
      varying vec4 vDrop;
      varying float vPulse;
      varying float vCross;
      varying vec2 vLanding;
      void main() {
        float t = uStreamTime * uWaterFlags.y;
        vPulse = aPulse;
        bool lobe = aDrop.w > 2.5;
        float roll = sin(t*4.2+aDrop.z*6.28);
        bool mist = aDrop.w > 1.5;
        float phase = fract(aDrop.z + t * (mist ? .64 : 1.36 + .66 * fract(aDrop.z * 3.)));
        vec3 p = position;
        vec2 flow = sign(aDirection);
        vCross = dot(p.xz,vec2(flow.y,-flow.x));
        vLanding = flow * dot(position.xz,flow);
        vDrop = vec4(aDrop.xy,phase,aDrop.w);
        if (aDrop.w < .5) {
          // Interpolate signed distance and runout in world units.
          // Interpolating their ratio bends the crest at every triangle
          // diagonal whenever two neighbouring jets have unequal throw.
          float extent = dot(flow,aDirection);
          vDrop.yz = (vec2(1.,aDrop.y) - aDrop.z) * extent;
        }
        if (lobe) {
          p.y += (.052 + .036*roll)*aPulse;
          p.xz += aDirection*(.023 + .043*roll);
        } else if (aDrop.w > .5) {
          p.xz += aDirection * phase * (.15 + .26 * fract(aDrop.z * 7.));
          p.y += mist ? .29*phase : 4.*phase*(1.-phase)*(.105 + .26*fract(aDrop.z*1.7));
        }
        vec4 mvPosition = modelViewMatrix * vec4(p,1.);
        if (lobe) {
          vec2 size = vec2(.41,.31)*(.61+.6*aDrop.z+.14*roll)*aPulse;
          mvPosition.xy += (aDrop.xy-.5)*size;
        } else if (aDrop.w > .5) {
          float size = mist ? .46+.44*phase : .044+.082*fract(aDrop.z*4.);
          mvPosition.xy += (aDrop.xy-.5)*size;
        }
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uStreamTime;
      uniform vec4 uWaterFlags;
      varying vec4 vDrop;
      varying float vPulse;
      varying float vCross;
      varying vec2 vLanding;
      void main() {
        float t = uStreamTime * uWaterFlags.y;
        float opacity;
        vec3 whitewater = vec3(.765,.975,1.);
        float radius = length(vDrop.xy-.5);
        float aa = min(.17,fwidth(radius));
        float pixel = max(fwidth(vCross),fwidth(vDrop.z));
        float detail = 1.-smoothstep(.038,.18,pixel);
        if (vDrop.w > 2.5) {
          // Top-lit rolling pockets. A cool return along the underside
          // separates individual lobes in front of the curtain.
          opacity = .91*(1.-smoothstep(.36-aa,.49+aa,radius));
          whitewater *= mix(vec3(.39,.68,.76),vec3(1.15,1.06,1.),smoothstep(.13,.69,vDrop.y));
        } else if (vDrop.w > .5) {
          float sprite = vDrop.w > 1.5 ? .25*(1.-smoothstep(.0,.5,radius)) : 1.-smoothstep(.16,.5,radius);
          opacity = sprite * sin(vDrop.z*3.14159)*(.08+.92*vPulse);
        } else {
          float u = vDrop.z;
          float impact = dot(vLanding,vec2(.51,.79));
          float along = vCross + impact;
          // Form pockets under the strongest jets. Both waves use world
          // coordinates so adjoining sheets keep a single moving boundary.
          float power = smoothstep(.14,.88,vPulse+.076*sin(3.6*vCross + 2.9*impact + sin(vCross*1.8+t)));
          // Measure from the jet foot. Distort both the rolling front
          // and the trailing rings, leaving quiet gaps between plumes.
          float travel = u/vDrop.y;
          float fold = sin(along*6.2+t*1.8) + .63*cos(along*14.-t*3.1);
          // Short recirculating pockets below a shallow chute and
          // broader wakes where the strongest jets reach a deep pool.
          float crest = .157+.243*power+.056*fold+.078*(vDrop.y-.67);
          float ring = travel-crest;
          // A fragment's world distance from the impact advances at
          // one speed even if the next jet has twice as much runout.
          float curl = sin(u*17.-t*5.7+1.06*fold-1.3*power);
          float churn = .5+.5*sin(u*21.+along*4.+sin(vCross*12.)-t*5.);
          float eddy = sin(along*10.9 + .86*sin(t*1.7+impact)+.84*curl) * cos(16.*u-t*5.14);
          float bubbles = smoothstep(.46,.81,eddy)*detail;
          // Anchor the core at the physical impact, not at the leading
          // wave. Keep it joined under weaker jets even when that wave
          // rolls back. The outer lace can still split into free eddies.
          float contact = 1.-smoothstep(.0,.107+.085*power+.05*churn,travel);
          // Soften the roll only where the return and individual
          // bubbles are resolved. Preserve contact at the jet foot.
          float nearby = 1.-smoothstep(.027,.069,pixel);
          float foam = (1.-smoothstep(-.062-.043*nearby,.057+.036*nearby,ring))*(.62+.36*churn);
          float lace = smoothstep(.38,.95,curl)*smoothstep(-.065,.073,ring)
            * (1.-smoothstep(.16,.59,ring))*(.31+.66*churn);
          float core = max(contact*(.85+.13*churn),foam*(.76+.24*power));
          // The lip of the return can separate from the air beneath
          // it. Mask the interior holes at a coarse pixel footprint.
          float holes = smoothstep(.24,.74,-eddy)*smoothstep(.06,.26,travel)*detail;
          float outer = max(lace*detail,bubbles*.79)*(.55+.45*power);
          outer *= 1.-nearby*(.23+.46*smoothstep(.0,.37,ring));
          opacity = max(core*(1.-.54*holes),outer);
          opacity *= 1.-smoothstep(.72,1.,travel);
          // Beyond the tucked footprint, blend against the bank and
          // round off the free end faster than the impact itself.
          if (vDrop.x < 0.) {
            float side = -vDrop.x*(1.+.82*max(0.,travel)+.058*fold);
            opacity *= 1.-smoothstep(.42,.99,side);
          }
          float rim = 1.-smoothstep(.012,.083,abs(ring));
          // Break the continuous white outline at the quieter pockets.
          float froth = max(rim*(1.-.57*nearby*(1.-churn)),max(bubbles,churn*.81));
          whitewater *= mix(vec3(.33,.72,.82),vec3(1.13,1.04,1.),froth);
          whitewater *= mix(vec3(1.),vec3(.79,.932,1.),contact);
        }
        #ifdef USE_FOG
          whitewater *= mix(vec3(.16,.29,.52),vec3(1.),smoothstep(.05,.55,fogColor.g));
        #endif
        gl_FragColor = vec4(whitewater,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
