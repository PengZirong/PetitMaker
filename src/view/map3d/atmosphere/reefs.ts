import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { SEA_Y } from '../geometry/coords';
import type { RenderProfile } from '../../../state/display/render-profile';
import { trimTerrain } from '../draw/terrain-range';
import { weather } from './weather';

// Low outcrops beyond the editable coast. One shared geometry, no lighting,
// shadow maps, object slots, ray hits or time-dependent sky coordinates.
export function reefs(width: number, height: number, environment: RenderProfile['environment']) {
  const palette = weather[environment];
  const mist = new THREE.Color(palette.haze);
  const turf = new THREE.Color(environment === 'snow' ? '#e0eceb' : '#397e6d');
  const cliff = new THREE.Color('#2e5962');
  const tide = new THREE.Color('#549ba3');
  const glint = new THREE.Color(palette.horizon);
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const forest = new THREE.Color(environment === 'snow' ? '#92b6c8' : '#235e59');
  const sunlit = new THREE.Color(environment === 'snow' ? '#cee0e5' : '#a39a43');
  const count = 16;
  // The ridge and shrubbery share front-surface depth before fog blending.
  for (const far of [true,false]) for (let id = 0; id < 16; id++) {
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
    const rise = ledge ? 1.36 + 1.17*rand(5) : 1.19 + 2.06*rand(5);
    const phase = 6.28*rand(6);
    const facing = (across ? 1 : -1)*sign > 0;
    const point = (u: number, v: number, y: number, tint: THREE.Color) => {
      const along = center+u, away = sign*(distance+v);
      pos.push(across ? along : away, y, across ? away : along);
      colors.push(tint.r,tint.g,tint.b);
    };
    if (far) {
      // Keep stretches of open horizon. Offset the crest and the smaller
      // spur behind the foreground island, with different slope lengths.
      if (id % 4 === 2) continue;
      const peak = .55*(rand(7)-.5);
      const spur = peak + (peak > 0 ? -.51 : .48);
      const shift = .84*(rand(8)-.5);
      const high = 3.04+2.36*rand(9);
      for (let k=0; k<=12; k++) {
        const x = (k-6 + (k===0 || k===12 ? 0 : .65*(rand(200+k)-.5)))/6;
        const crest = .21+.84*Math.exp(-12*(x-peak)**2)+.55*Math.exp(-26*(x-spur)**2);
        const y = high*crest*Math.sqrt(1-x*x)*(.85+.25*rand(220+k));
        const u = length*(shift+1.61*x);
        const fog = .58+.21*rand(8);
        const base = cliff.clone().lerp(mist,.84);
        const i = pos.length/3;
        point(u,11,SEA_Y,base);
        point(u,19+4*rand(240+k),SEA_Y+y,cliff.clone().lerp(mist,fog));
        point(u,31,SEA_Y,base);
        if (!k) continue;
        for (const a of [i-3,i-2]) {
          if (facing) indices.push(a,a+1,a+3,a+1,a+4,a+3);
          else indices.push(a,a+3,a+1,a+1,a+3,a+4);
        }
      }
      continue;
    }
    const offset = pos.length/3;
    // A thin tidal shelf surrounds the shaded stone and a rolling crown.
    const rings = [[1.34,0], [1.08,.006], [.97,.021], [.83,.37], [.65,.70], [.42,.95], [0,1]] as const;
    for (const [j,[r,y]] of rings.entries()) {
      for (let k=0;k<count;k++) {
        const a = k * Math.PI*2/count;
        const u = Math.cos(a), v = Math.sin(a);
        const tooth = .88 + .11*Math.cos(3*a+phase)+.14*(rand(50+k)-.5);
        const along = length*(r*u*tooth + .23*y*Math.sin(phase));
        const away = breadth*r*v*tooth;
        // Break the skyline with a valley crossing the whole island.
        const cross = r*u*tooth;
        const valley = .61*Math.exp(-37*(cross-.24*Math.sin(phase))**2);
        // A shallow saddle and two uneven shoulders break the long
        // ledge silhouette, including from the low beach lens.
        const ridge = ledge ? .93 - valley + .26*r*Math.sin(3*a+phase) + .16*cross :
          1.12+.38*cross*Math.sin(phase)-valley+.19*r*Math.cos(5*a+phase);
        const top = ridge + .24*r*(rand(91+k)-.5);
        const level = SEA_Y + .014 + rise*y*top;
        const tint = (j===0 ? mist : j===1 ? tide : j===2 ? glint : j<4 ? cliff : turf).clone()
          .multiplyScalar(.83 + .16*r*Math.sin(a+phase) + .17*y)
          .lerp(mist, .19 + .24*rand(2) + .15*(1-y));
        point(along,away,level,tint);
        if (!j) continue;
        const p = offset + (j-1)*count+k, q = p-k+(k+1)%count;
        const b = facing ? q : p;
        const c = b===q ? p : q;
        indices.push(b,c,b+count);
        if (j+1<rings.length) indices.push(c,c+count,b+count);
      }
    }
    // Root compact groves on the near shoulder. Interpolate between
    // adjacent ring vertices so the crowns follow the sloping terrain.
    // Gaps, mixed widths and a few tall tips leave the saddle legible.
    // On bare islets keep one of the two shoulders exposed.
    const bare = id%5 === 3;
    // Close shoals appear larger through the beach lens. Keep their
    // scrub low and reserve the taller spires for distant headlands.
    const scale = .65+.52*THREE.MathUtils.smoothstep(rand(2),.17,.59);
    const groups = bare ? 1 : length > 16 ? 3 : 2;
    for (let g=0; g<groups; g++) {
      const anchor = 9 + (g+.08+.84*rand(300+g))*6/groups;
      const trees = (bare ? 1 : 2)+Math.floor(3*rand(310+g));
      for (let m=0; m<trees; m++) {
        const pick = (n: number) => rand(400+100*g+10*m+n);
        const t = THREE.MathUtils.clamp(anchor + (m-(trees-1)*.5)*(.24+.22*pick(1)),8,15);
        const ring = m === 0 || rand(320+g) < .47 ? 5 : 4;
        const a = 3*(offset+ring*count+Math.floor(t));
        const at = (axis: number) => THREE.MathUtils.lerp(pos[a+axis]!,pos[a+axis+3]!,t-Math.floor(t));
        const u = at(across ? 0 : 2)-center;
        const v = sign*at(across ? 2 : 0)-distance;
        const y = Math.max(SEA_Y+.02,at(1)-.34);
        const spire = scale > .78 && pick(2)<.34;
        const radius = scale*Math.min(.16*length,(spire ? .53 : .93)+.68*pick(3));
        const h = .39+scale*(.76+1.13*pick(4)+(spire ? .85 : 0));
        // A cool understorey with a few warm deciduous crowns.
        const tone = forest.clone().lerp(turf,pick(5));
        if (!spire && pick(8) > .49) tone.lerp(sunlit,.27+.48*pick(9));
        const start = pos.length/3;
        for (let j=0; j<2; j++) for (let k=0; k<5; k++) {
          const a = phase+k*2*Math.PI/5+pick(6);
          const r = radius*(j ? (spire ? .39 : .72) : 1);
          const tint = tone.clone().multiplyScalar(.69+.4*j+.16*Math.cos(a))
            .lerp(mist,.075+.19*rand(2)+.073*pick(7));
          const shoulder = (spire ? .55 : .82)+.075*Math.cos(2*a+phase);
          point(u+r*Math.cos(a),v+.74*r*Math.sin(a),y+j*h*shoulder,tint);
        }
        point(u+.22*radius*Math.sin(phase),v,y+h,tone.lerp(mist,.14+.21*rand(2)));
        for (let k=0; k<5; k++) {
          const a = start+k, b = start+(k+1)%5;
          const [p,q] = facing ? [b,a] : [a,b];
          indices.push(p,q,p+5,q,q+5,p+5,p+5,q+5,start+10);
        }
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
  // Fog must blend only once along each ray, even where two ridges or
  // three treetops overlap. Both passes precede the transparent sea.
  // Reuse the same positions and indices, clipping outside the lens.
  const depth = new THREE.MeshBasicMaterial({ colorWrite:false, transparent:true, fog:false });
  const surface = new THREE.Mesh(geometry,depth);
  surface.name = 'offshore-depth';
  surface.renderOrder = -3;
  surface.raycast = () => {};
  mesh.add(surface);
  trimTerrain(surface);
  trimTerrain(mesh);
  return {
    mesh,
    update(camera: THREE.PerspectiveCamera, distance: number) {
      const pitch = Math.asin(THREE.MathUtils.clamp(camera.matrixWorld.elements[9]!, -1, 1));
      const upper = THREE.MathUtils.radToDeg(pitch) - camera.getEffectiveFOV()/2;
      material.opacity = .74 * (1-THREE.MathUtils.smoothstep(upper, 5, 13))
        * (1-THREE.MathUtils.smoothstep(distance, 34, 57));
      mesh.visible = material.opacity > .005;
    },
    dispose() {
      mesh.removeFromParent();
      surface.removeFromParent();
      depth.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
