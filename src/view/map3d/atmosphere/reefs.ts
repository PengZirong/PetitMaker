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
  const turf = new THREE.Color(environment === 'snow' ? '#e0eceb' : '#4e936a');
  const cliff = new THREE.Color('#2e5962');
  const tide = new THREE.Color('#559da0');
  const glint = new THREE.Color(palette.horizon);
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const forest = new THREE.Color(environment === 'snow' ? '#92b6c8' : '#15484b');
  const sunlit = new THREE.Color(environment === 'snow' ? '#cee0e5' : '#aeae48');
  const count = 16;
  // Walk the coastline in order. Draw each foreground shoal next to its
  // own ridge so trimTerrain can discard whole stretches in both passes.
  for (const id of [0,1,2,3,11,10,9,8,7,6,5,4,12,13,14,15]) {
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
    const rise = ledge ? 1.88 + 1.04*rand(5) : 1.31 + 1.92*rand(5);
    const phase = 6.28*rand(6);
    const facing = (across ? 1 : -1)*sign > 0;
    const point = (u: number, v: number, y: number, tint: THREE.Color, alpha = 1) => {
      const along = center+u, away = sign*(distance+v);
      pos.push(across ? along : away, y, across ? away : along);
      colors.push(tint.r,tint.g,tint.b,alpha);
    };
    // Ridge and grove both use three vertices per cross section.
    const joinSection = () => {
      const first = pos.length/3 - 6;
      for (let a=first;a<first+2;a++) {
        if (facing) indices.push(a,a+1,a+3,a+1,a+4,a+3);
        else indices.push(a,a+3,a+1,a+1,a+3,a+4);
      }
    };
    if (id % 4 !== 2) {
      // Keep stretches of open horizon. Offset the crest and the smaller
      // spur behind the foreground island, with different slope lengths.
      const peak = .55*(rand(7)-.5);
      const spur = peak + (peak > 0 ? -.51 : .48);
      const shift = .84*(rand(8)-.5);
      const high = 3.14+2.47*rand(9);
      for (let k=0; k<=12; k++) {
        const x = (k-6 + (k===0 || k===12 ? 0 : .65*(rand(200+k)-.5)))/6;
        const crest = .21+.84*Math.exp(-12*(x-peak)**2)+.55*Math.exp(-26*(x-spur)**2);
        const y = high*crest*Math.sqrt(1-x*x)*(.85+.25*rand(220+k));
        const u = length*(shift+1.61*x);
        const fog = .56+.16*rand(8)+.09*rand(220+k);
        const base = cliff.clone().lerp(mist,.84);
        // The sea plane ends before some distant ridges. Feather to the
        // sky along both feet and taper the tips in the same depth pass.
        const spine = 19+4*rand(240+k);
        const shelf = Math.sqrt(1-x*x);
        const inlet = .55+.36*rand(260+k);
        point(u,spine-1-8*inlet*shelf,SEA_Y-.61-1.2*(1-shelf),base,0);
        point(u,spine,SEA_Y+y,cliff.clone().lerp(mist,fog),.9*shelf);
        point(u,spine+1+7*shelf,SEA_Y-.83,base,0);
        if (k) joinSection();
      }
    }
    const offset = pos.length/3;
    // A thin tidal shelf surrounds the shaded stone and a rolling crown.
    const rings = [[1.17,0], [.98,.021], [.84,.31], [.64,.69], [.42,.95], [0,1]] as const;
    const haze = .05+.33*rand(2);
    for (const [j,[r,y]] of rings.entries()) {
      for (let k=0;k<count;k++) {
        const a = k * Math.PI*2/count;
        const u = Math.cos(a), v = Math.sin(a);
        const tooth = .88 + .11*Math.cos(3*a+phase)+.14*(rand(50+k)-.5);
        const along = length*(r*u*tooth + .23*y*Math.sin(phase));
        const away = breadth*r*v*tooth;
        // Break the skyline with a valley crossing the whole island.
        const cross = r*u*tooth;
        const valley = .52*Math.exp(-47*(cross-.27*Math.sin(phase))**2);
        // A shallow saddle and two uneven shoulders break the long
        // ledge silhouette, including from the low beach lens.
        const ridge = ledge ? 1.05 - valley + .36*r*Math.sin(3*a+phase) + .22*cross :
          1.12+.38*cross*Math.sin(phase)-valley+.19*r*Math.cos(5*a+phase);
        const knoll = .14*Math.sin(11*cross+phase)+.16*Math.cos(21*cross+2*phase);
        const top = Math.max(.21, ridge + knoll + .30*r*(rand(91+k)-.5));
        const level = SEA_Y + .014 + rise*y*top;
        const sun = .5+.5*Math.sin(4*a+phase);
        const tint = (j===0 ? tide : j===1 ? glint : j===2 ? cliff : turf).clone();
        if (j>=3) tint.lerp(sunlit,.38*sun*y).multiplyScalar(.54+.49*sun+.29*top);
        tint.lerp(mist, j===0 ? .81 : haze+.10*(1-y));
        if (r || !k) point(along,away,level,tint);
        if (!j) continue;
        const p = offset + (j-1)*count+k, q = p-k+(k+1)%count;
        const b = facing ? q : p;
        const c = b===q ? p : q;
        indices.push(b,c,r ? b+count : offset+j*count);
        if (j+1<rings.length) indices.push(c,c+count,b+count);
      }
    }
    // Plant short runs of connected crowns on the grass shoulder.
    // Following the actual ring keeps the roots down in each saddle.
    const groups = length>17 ? 3 : id%5===3 ? 1 : 2;
    const scale = Math.min(.16*length,.98+.09*rand(2));
    const ring = offset + 3*count;
    for (let g=0; g<groups; g++) {
      const pick = (n: number) => rand(300+g*100+n);
      const steps = (rand(2)<.42 || groups===1 ? 13 : 8)+Math.floor(3*pick(0));
      const coverage = .68+.30*pick(1);
      const left = g + (1-coverage)*pick(2);
      const hue = pick(3);
      const h = scale*(1.08+.78*pick(4));
      for (let m=0;m<=steps;m++) {
        const x = (m+(m===0 || m===steps ? 0 : .57*(pick(10+m)-.5)))/steps;
        // Keep the samples on the monotone, near half of the ring.
        const t = 9+6*(left+coverage*x)/groups;
        const a = Math.floor(t);
        const at = (axis: number) => THREE.MathUtils.lerp(pos[3*(ring+a)+axis]!,
          pos[3*(ring+(a+1)%count)+axis]!,t-a);
        const u = at(across ? 0 : 2)-center;
        const v = sign*at(across ? 2 : 0)-distance;
        const y = at(1);
        // A few taller tips surrounded by broadleaf shoulders. The
        // understorey shades into the ground instead of a hard cutout.
        const taper = Math.min(1,6*x,6*(1-x));
        const trunk = Math.floor(m/4);
        const tip = pick(20+trunk)<.15;
        const cap = (m%4===1 || m%4===2) ? 1 : .54;
        const crown = tip ? [.49,1.14,.71,.48][m%4]! : cap*(.59+.51*pick(30+trunk));
        const lift = h*taper*(crown+.19*pick(80+m));
        const radius = scale*(.45+.82*taper)*(1+.42*pick(40+m));
        const tint = forest.clone().lerp(turf,.21+.55*pick(50+trunk));
        if (!tip && hue+pick(60+trunk)>.80) tint.lerp(sunlit,.21+.43*pick(64+trunk));
        const shade = forest.clone().multiplyScalar(.74).lerp(mist,haze*.47);
        point(u,v,Math.max(SEA_Y+.01,y-.27),shade);
        point(u,v+(.24+.44*pick(55+m))*radius,y+lift,tint.lerp(mist,haze*.68+.05*pick(70+m)));
        point(u,v+1.2*radius,Math.max(SEA_Y+.01,y-.72),shade);
        if (m) joinSection();
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, fog:false });
  if (environment === 'day') {
    // The baked haze follows each island's offset from the map edge.
    // Recover some contrast on the nearer shore using actual eye range,
    // independent of pan, projection and the orbit target. Leave the
    // depth prepass, feathered alpha and distant ridge colours intact.
    material.customProgramCacheKey = () => 'offshore-day-range-v2';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uReefMist = { value: mist };
      shader.uniforms.uReefTide = { value: tide };
      shader.vertexShader = 'uniform vec3 uReefMist, uReefTide;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', /* glsl */ `
          #include <project_vertex>
          float nearShore = 1.-smoothstep(24.,96.,length(mvPosition.xyz));
          vec3 veil = max(uReefMist-vColor.rgb,vec3(0.));
          vColor.rgb -= .78*nearShore*vColor.rgb*veil;
          // The two pale rings lie below the turf. At this height the
          // darker rock and low tree roots have less green than the tide.
          float level = transformed.y - (${SEA_Y});
          if (level > .01 && level < .18 && vColor.g > .50) {
            // Only the inner, sky-coloured ring catches a strong glint.
            // The tide at its foot follows the same sheltered sections.
            float swell = sin(dot(transformed.xz,vec2(.31,-.21)))
                        + .58*cos(dot(transformed.xz,vec2(.13,.39)));
            float exposure = smoothstep(-.12,1.25,swell);
            float wash = .89 - mix(.13,.56,step(.50,vColor.r))*exposure;
            vColor.rgb = mix(vColor.rgb,uReefTide,wash);
          }
        `);
    };
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'offshore-reefs';
  mesh.raycast = () => {};
  mesh.renderOrder = -2;
  // Fog must blend only once along each ray, even where two ridges or
  // three treetops overlap. Both passes precede the transparent sea.
  // Reuse the same positions and indices, clipping outside the lens.
  const depth = new THREE.MeshBasicMaterial({ colorWrite:false, vertexColors:true, alphaTest:.003, transparent:true, fog:false });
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
