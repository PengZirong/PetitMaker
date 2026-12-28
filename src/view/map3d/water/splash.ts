import * as THREE from 'three';
import type { FallSheet } from '../geometry/terrain/terrain-water';

/** Merge every landing in a bucket. Local coordinates encode either the foam strip or the
 * two corners of a camera-facing drop. No per-frame CPU particle uploads. */
export function splashGeometry(sheets: readonly FallSheet[]): THREE.BufferGeometry {
  const positions: number[] = [], properties: number[] = [], normals: number[] = [], index: number[] = [];
  for (const { a, b, out, landing, top } of sheets) {
    const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const count = Math.ceil(span * 12);
    const reach = Math.min(1.08, .61 + (top - landing) * .29);
    for (let i = 0; i <= count; i++) {
      const start = positions.length / 3;
      const seed = Math.sin((i + 1) * 13.57 + a[0] * 71.81 + a[1] * 48.53) * 3917.41;
      const phase = seed - Math.floor(seed);
      for (let j = 0; j < 4; j++) {
        const x = j === 1 || j === 2 ? 1 : 0, y = j > 1 ? 1 : 0;
        const across = i ? (i - .82 + phase * .64) / count : x;
        const forward = i ? .18 + phase * .196 : y * reach;
        positions.push(a[0] + (b[0]-a[0])*across + out[0]*forward, landing+.017,
          a[1] + (b[1]-a[1])*across + out[1]*forward);
        properties.push(x,y,phase,i === 0 ? 0 : i % 3 ? 1 : 2);
        normals.push(out[0],out[1]);
      }
      index.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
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
      attribute vec2 aDirection;
      uniform float uStreamTime;
      uniform vec4 uWaterFlags;
      varying vec4 vDrop;
      varying float vCross;
      varying vec2 vLanding;
      void main() {
        float t = uStreamTime * uWaterFlags.y;
        bool mist = aDrop.w > 1.5;
        float phase = fract(aDrop.z + t * (mist ? .64 : 1.36 + .66 * fract(aDrop.z * 3.)));
        vec3 p = position;
        vCross = dot(p.xz,vec2(aDirection.y,-aDirection.x));
        vLanding = aDirection * dot(position.xz,aDirection);
        vDrop = vec4(aDrop.xy,phase,aDrop.w);
        if (aDrop.w > .5) {
          p.xz += aDirection * phase * (.15 + .26 * fract(aDrop.z * 7.));
          p.y += mist ? .29*phase : 4.*phase*(1.-phase)*(.105 + .26*fract(aDrop.z*1.7));
        }
        vec4 mvPosition = modelViewMatrix * vec4(p,1.);
        if (aDrop.w > .5) {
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
      varying float vCross;
      varying vec2 vLanding;
      void main() {
        float t = uStreamTime * uWaterFlags.y;
        float opacity;
        if (vDrop.w > .5) {
          float r = length(vDrop.xy-.5);
          float sprite = vDrop.w > 1.5 ? .38*(1.-smoothstep(.0,.5,r)) : 1.-smoothstep(.16,.5,r);
          opacity = sprite * sin(vDrop.z*3.14159);
        } else {
          float u = vDrop.y;
          float impact = dot(vLanding,vec2(.51,.79));
          float along = vCross + impact;
          // Form pockets under the strongest jets. Both waves use world
          // coordinates so adjoining sheets keep a single moving boundary.
          float power = .5+.5*sin(3.6*vCross + 2.9*impact + sin(vCross*1.8+t));
          float crest = .37+.26*power+.087*sin(along*6.2+t*1.8)+.05*cos(along*14.-t*3.1);
          float detail = 1.-smoothstep(.045,.22,fwidth(vCross));
          float churn = .5+.5*sin(u*21.+along*4.+sin(vCross*12.)-t*5.);
          float eddy = sin(along*8.1 + .86*sin(t*1.7+impact)) * cos(14.*u-t*3.3);
          float bubbles = smoothstep(.59,.85,eddy)*detail;
          float band = smoothstep(.035,.11,abs(u-crest-.18));
          opacity = (.72+.24*churn)*(1.-smoothstep(crest-.18,crest+.06,u)) + .59*(1.-band)*churn*detail;
          opacity = max(opacity * (.65+.35*power), bubbles * .59);
          opacity *= 1.-smoothstep(.82,1.,u);
        }
        vec3 whitewater = vec3(.78,.98,.97);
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
