import * as THREE from 'three';
import type { FallSheet } from '../geometry/terrain/terrain-water';

/** Merge every landing in a bucket. Local coordinates encode either the foam strip or the
 * two corners of a camera-facing drop. No per-frame CPU particle uploads. */
export function splashGeometry(sheets: readonly FallSheet[]): THREE.BufferGeometry {
  const positions: number[] = [], properties: number[] = [], normals: number[] = [], index: number[] = [];
  for (const { a, b, out, landing, top } of sheets) {
    const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const count = Math.ceil(span * 9);
    const reach = Math.min(.57, .26 + (top - landing) * .14);
    for (let i = 0; i <= count; i++) {
      const start = positions.length / 3;
      const seed = Math.sin((i + 1) * 13.57 + a[0] * 71.81 + a[1] * 48.53) * 3917.41;
      const phase = seed - Math.floor(seed);
      for (let j = 0; j < 4; j++) {
        const x = j === 1 || j === 2 ? 1 : 0, y = j > 1 ? 1 : 0;
        const across = i ? (i - .82 + phase * .64) / count : x;
        const forward = i ? .032 + phase * .092 : y * reach;
        positions.push(a[0] + (b[0]-a[0])*across + out[0]*forward, landing+.017,
          a[1] + (b[1]-a[1])*across + out[1]*forward);
        properties.push(x,y,phase,i ? 1 : 0);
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
  geo.boundingSphere!.radius += .65;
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
      void main() {
        float t = uStreamTime * uWaterFlags.y;
        float phase = fract(aDrop.z + t * (1.36 + .66 * fract(aDrop.z * 3.)));
        vec3 p = position;
        vCross = dot(p.xz,vec2(aDirection.y,-aDirection.x));
        vDrop = vec4(aDrop.xy,phase,aDrop.w);
        if (aDrop.w > .5) {
          p.xz += aDirection * phase * (.15 + .26 * fract(aDrop.z * 7.));
          p.y += 4. * phase * (1.-phase) * (.068 + .175 * fract(aDrop.z * 1.7));
        }
        vec4 mvPosition = modelViewMatrix * vec4(p,1.);
        if (aDrop.w > .5) mvPosition.xy += (aDrop.xy - .5) * (.038 + .073 * fract(aDrop.z * 4.));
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
      void main() {
        float t = uStreamTime * uWaterFlags.y;
        float opacity;
        if (vDrop.w > .5) {
          opacity = (1.-smoothstep(.16,.50,length(vDrop.xy-.5))) * sin(vDrop.z*3.14159);
        } else {
          float u = vDrop.y;
          float crest = .46+.18*sin(vCross*11.+t*2.3)+.105*cos(vCross*19.-t*3.1);
          float churn = .5+.5*sin(u*21.+vCross*4.+sin(vCross*12.)-t*5.);
          float band = smoothstep(.035,.11,abs(u-crest-.18));
          opacity = (.71+.23*churn)*(1.-smoothstep(crest-.15,crest+.12,u)) + .5*(1.-band)*churn;
        }
        gl_FragColor = vec4(vec3(.84,1.,.97),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
