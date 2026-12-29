import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { SEA_Y } from '../geometry/coords';
import type { RenderProfile } from '../../../state/display/render-profile';
import { weather } from './weather';

// Low outcrops beyond the editable coast. One indexed batch, no lighting,
// shadow maps, object slots, ray hits or time-dependent sky coordinates.
export function reefs(width: number, height: number, environment: RenderProfile['environment']) {
  const palette = weather[environment];
  const mist = new THREE.Color(palette.haze);
  const turf = new THREE.Color(environment === 'snow' ? '#e0eceb' : '#397e6d');
  const cliff = new THREE.Color('#2e5962');
  const glint = new THREE.Color(palette.horizon);
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const count = 24;
  for (let id = 0; id < 16; id++) {
    const rand = (k: number) => hashInts01(837, id, k);
    const across = id < 8;
    const edge = (across ? height : width) / 2;
    const span = (across ? width : height) / 2;
    const sign = id % 8 < 4 ? 1 : -1;
    const center = span * ((id%4 - 1.5)*.51 + .31*(rand(1)-.5));
    const distance = edge + 18 + 29*rand(2);
    const length = Math.min(.263*span, 6+16*rand(3));
    const breadth = 3+5*rand(4);
    const rise = 1.1 + 5.3*rand(5);
    const phase = 6.28*rand(6);
    const offset = pos.length/3;
    // A thin tidal shelf surrounds the shaded stone and a rolling crown.
    const rings = [[1.09,0], [1,.02], [.9,.27], [.81,.38], [.64,.69], [.33,1], [0,1]] as const;
    for (const [j,[r,y]] of rings.entries()) {
      for (let k=0;k<count;k++) {
        const a = k * Math.PI*2/count;
        const u = Math.cos(a), v = Math.sin(a);
        const tooth = .88 + .11*Math.cos(3*a+phase)+.14*(rand(50+k)-.5);
        const along = center + length*(r*u*tooth + .23*y*Math.sin(phase));
        const away = sign*(distance + breadth*r*v*tooth);
        const top = 1+.31*r*Math.cos(a+phase)+.27*r*Math.sin(4*a+phase)+.32*r*(rand(91+k)-.5);
        const level = SEA_Y + .014 + rise*y*top;
        pos.push(across ? along : away, level, across ? away : along);
        const tint = (j<2 ? glint : j<4 ? cliff : turf).clone()
          .multiplyScalar(.83 + .16*r*Math.sin(a+phase) + .17*y)
          .lerp(mist, .40 + .22*rand(2) + .11*(1-y));
        colors.push(tint.r, tint.g, tint.b);
        if (!j) continue;
        const p = offset + (j-1)*count+k, q = p-k+(k+1)%count;
        const b = (across ? 1 : -1)*sign > 0 ? q : p;
        const c = b===q ? p : q;
        indices.push(b,c,b+count);
        if (j+1<rings.length) indices.push(c,c+count,b+count);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, fog:false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'offshore-reefs';
  mesh.raycast = () => {};
  mesh.renderOrder = -2;
  return {
    mesh,
    update(camera: THREE.PerspectiveCamera, distance: number) {
      const pitch = Math.asin(THREE.MathUtils.clamp(camera.matrixWorld.elements[9]!, -1, 1));
      const upper = THREE.MathUtils.radToDeg(pitch) - camera.getEffectiveFOV()/2;
      material.opacity = .67 * (1-THREE.MathUtils.smoothstep(upper, 5, 13))
        * (1-THREE.MathUtils.smoothstep(distance, 34, 57));
      mesh.visible = material.opacity > .005;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
