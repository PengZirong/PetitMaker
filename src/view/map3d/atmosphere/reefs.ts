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
  const tide = new THREE.Color('#549ba3');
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
    // Offset pairs of high headlands and long low ledges. Do not
    // space identical cones along the horizon.
    const ledge = id % 3 === 1;
    const length = Math.min(.31*span, (ledge ? 15 : 9)+13*rand(3));
    const breadth = 3+5*rand(4);
    const rise = ledge ? 2.08 + 1.92*rand(5) : 1.42 + 4.18*rand(5);
    const phase = 6.28*rand(6);
    const offset = pos.length/3;
    // A thin tidal shelf surrounds the shaded stone and a rolling crown.
    const rings = [[1.34,0], [1.08,.006], [.97,.021], [.88,.23], [.81,.46], [.69,.72], [.42,.95], [0,1]] as const;
    for (const [j,[r,y]] of rings.entries()) {
      for (let k=0;k<count;k++) {
        const a = k * Math.PI*2/count;
        const u = Math.cos(a), v = Math.sin(a);
        const tooth = .88 + .11*Math.cos(3*a+phase)+.14*(rand(50+k)-.5);
        const along = center + length*(r*u*tooth + .23*y*Math.sin(phase));
        const away = sign*(distance + breadth*r*v*tooth);
        // Break the skyline with a valley crossing the whole island.
        const cross = r*u*tooth;
        const valley = .61*Math.exp(-37*(cross-.24*Math.sin(phase))**2);
        // A shallow saddle and two uneven shoulders break the long
        // ledge silhouette, including from the low beach lens.
        const ridge = ledge ? .93 - valley + .26*r*Math.sin(3*a+phase) + .16*cross :
          1.12+.38*cross*Math.sin(phase)-valley+.19*r*Math.cos(5*a+phase);
        const top = ridge + .24*r*(rand(91+k)-.5);
        const level = SEA_Y + .014 + rise*y*top;
        pos.push(across ? along : away, level, across ? away : along);
        const tint = (j===0 ? mist : j===1 ? tide : j===2 ? glint : j<5 ? cliff : turf).clone()
          .multiplyScalar(.83 + .16*r*Math.sin(a+phase) + .17*y)
          .lerp(mist, .24 + .33*rand(2) + .07*(1-y));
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
