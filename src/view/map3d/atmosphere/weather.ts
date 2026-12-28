import { InstanceRevision } from '../layers/instance-revision';
import type { InstanceGroup } from '../layers/object-layer';
import * as THREE from 'three';
import type { RenderProfile } from '../../../state/display/render-profile';
import { daylight } from '../render-profiles/daylight';

export const weather = {
  day: { ...daylight, ambient: .82, cloud: '#ffffffa0' },
  sunset: { sky: '#8c80ba', horizon: '#ffcb8d', haze: 0xffb489, sun: 0xffab68, energy: 2.48,
    skyFill: 0xb6b1fe, bounce: 0xff8361, fill: .5, ambient: .65, cloud: '#ffd8b3ba' },
  night: { sky: '#182345', horizon: '#586ba1', haze: 0x384e7b, sun: 0x99beff, energy: .82,
    skyFill: 0x739ee8, bounce: 0x624579, fill: .58, ambient: .20, cloud: '#7281b53d' },
  snow: { sky: '#91b8d1', horizon: '#e8f2ff', haze: 0xd3e4fa, sun: 0xfff6f2, energy: 1.96,
    skyFill: 0xc7e5ff, bounce: 0xd9edff, fill: .78, ambient: 1, cloud: '#fdfdffcc' },
};

function random(i: number): number {
  const v = Math.sin(i * 18.273 + 73.9) * 47287.123;
  return v - Math.floor(v);
}

export function cloudSky(env: RenderProfile['environment']): THREE.Texture {
  const palette = weather[env];
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = palette.sky;
  c.fillRect(0,0,1024,512);
  if (env === 'night') {
    c.fillStyle = '#fff6cb';
    for (let i = 1; i <= 180; i++) c.fillRect(1024 * random(i), 76 * random(-i), 1.35, 1.35);
  }
  // Paint distant flattened wisps under rounded cumulus. Repeat the lobes
  // that cross the wrap edge, so an orbit can cross north without a pop.
  for (let pass = 0; pass < 2; pass++) {
    const n = pass ? 13 : 16;
    for (let i = 1; i <= n; i++) {
      const id = i + pass * 23;
      const x = (i - .5 + .65 * (random(id) - .5)) * 1024 / n;
      const y = (pass ? 38 : 33) * random(-id) + (pass ? 24 : 31);
      const scale = .48 + .74 * random(id * 42);
      const w = (pass ? 35 : 46) * scale;
      const h = (pass ? 14 : 3) * scale;
      const paint = c.createLinearGradient(0, y-h, 0, y+h*.65);
      paint.addColorStop(0, palette.cloud);
      paint.addColorStop(.62, palette.cloud);
      paint.addColorStop(1, env === 'night' ? '#38346439' : env === 'sunset' ? '#da92aa54' : '#b5d9ef48');
      c.fillStyle = paint;
      c.globalAlpha = pass ? .82 : .37;
      c.beginPath();
      for (let k = -1; k <= 1; k++) {
        if (Math.abs(x + 1024*k - 512) > 512 + w*2) continue;
        for (let j = -5; j <= 5; j++) {
          const size = (.55 + .58 * random(j + id * 38)) * (1. - .14 * Math.abs(j));
          const cx = x + k*1024 + w*j*.21;
          const cy = y + h*(.45-size*.58);
          c.moveTo(cx + w*size*.55, cy);
          c.ellipse(cx,cy,w*size*.55,h*size,0,0,2*Math.PI);
        }
      }
      c.fill();
    }
  }
  // The outer sea fades into the background. Wash out low cloud banks
  // before that transition so they cannot appear under the water surface.
  c.globalAlpha = 1;
  const veil = c.createLinearGradient(0, 45, 0, 72);
  veil.addColorStop(0, palette.sky + '00');
  veil.addColorStop(1, palette.sky);
  c.fillStyle = veil;
  c.fillRect(0, 45, 1024, 27);
  const horizon = c.createLinearGradient(0, 72, 0, 252);
  horizon.addColorStop(0, palette.sky);
  horizon.addColorStop(1, palette.horizon);
  c.fillStyle = horizon;
  c.fillRect(0, 72, 1024, 440);
  // At a downward pitch the ocean perimeter fades onto this part of the
  // backdrop, below the cloud bank. Layer distant haze and narrow glints.
  // Wrap each stroke, so a camera crossing north never sees a seam.
  const sea = c.createLinearGradient(0,76,0,192);
  sea.addColorStop(0, palette.horizon+'00');
  sea.addColorStop(.34, palette.horizon+'83');
  sea.addColorStop(.53, palette.sky+'44');
  sea.addColorStop(1, palette.sky+'00');
  c.fillStyle = sea;
  c.fillRect(0,76,1024,116);
  c.fillStyle = palette.cloud;
  for (let i=1; i<=190; i++) {
    const x = random(i*271)*1024, y = 104+74*random(i*133);
    const width = 2 + 22*random(i*31);
    c.globalAlpha = (.13 + .27*random(i*14)) * (1 - Math.abs(141-y)/37);
    for (const cx of [x,x-1024,x+1024]) {
      if (cx < -width || cx > 1024+width) continue;
      c.beginPath();
      c.ellipse(cx, y, width, .32+.64*random(i*127), 0,0,2*Math.PI);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'preview-sky-strip';
  texture.wrapS = THREE.RepeatWrapping;

  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** UV scrolling in the existing background pass, with no independent frame loop.
 * Use heading, not camera position, to avoid sliding clouds during map pans. */
export function aimSky(sky: THREE.Texture, camera: THREE.PerspectiveCamera, time: number): void {
  const basis = camera.matrixWorld.elements;
  const pitch = Math.asin(THREE.MathUtils.clamp(basis[9], -1, 1));
  const yaw = Math.atan2(basis[8],basis[10]);
  sky.repeat.set(THREE.MathUtils.clamp(.46 * camera.aspect * 9/16, .18, .75), .7);
  // The background also shows through the outer ocean fade. Keep cloud
  // lobes above the projected horizon even with a narrow telephoto lens.
  const height = Math.tan(pitch) / Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) * .5);
  const topRow = THREE.MathUtils.clamp(84 + 118 * (height - 1), 0, 153);
  sky.offset.set(yaw / (2*Math.PI) + time * .00048, .3 - topRow / 512);
}

/** Small, deterministic field near the focus. No raycast targets or per-frame buffer uploads. */
export function particles(scene: THREE.Scene, time: THREE.IUniform<number>, profile: RenderProfile,
  target: THREE.Vector3) {
  const snow = profile.environment === 'snow';
  const night = profile.environment === 'night';
  const count = (snow ? 1250 : 115) * (profile.ultra ? 2 : 1);
  const capacity = count + (snow || night ? 0 : 128);
  const source = new THREE.BufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  const data = Float32Array.from({length: capacity * 3}, (_, i) => random(i));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data, 3));
  geo.setAttribute('origin',source);
  geo.setDrawRange(0,count);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uFocus: {value: target}, uSnow: { value: snow ? 1 : 0 },
      uTint: {value: new THREE.Color(night ? 0xffea82 : 0xfffdef)} },
    vertexShader: `
      attribute vec4 origin;
      varying vec2 turning;
      uniform float uTime, uSnow;
      uniform vec3 uFocus;
      varying float strength;
      void main(){
        vec3 p = position;
        p.y = fract(p.y + uTime * mix(.027,-.102,uSnow));
        p.xz = fract(p.xz + uTime * vec2(.013,.004) + .01 * sin(uTime + 22.0 * p.zx));
        vec3 world = vec3((p.x-.5)*34.,p.y*12.,(p.z-.5)*34.);
        world.xz = mod(world.xz - uFocus.xz + 17.,34.) - 17. + uFocus.xz;
        vec4 v = viewMatrix * vec4(world,1.);
        strength = smoothstep(.0,.13,p.y)*(1.-smoothstep(.75,1.,p.y)) *
          (1.-smoothstep(12.,17.,length(world.xz-uFocus.xz))) * (1.-smoothstep(28.,52.,-v.z));
        gl_PointSize = clamp(52. / max(1.,-v.z), 1., 6.);
        turning = vec2(0.);
        if (origin.w > 0.) {
          // Wind carries each falling petal out of the branch, with a
          // shallow corkscrew motion and a different release phase.
          float life = fract(position.y+uTime*(.187+.085*position.z));
          float phase = position.x*6.28318 + 5.4*life;
          vec3 drift = vec3(cos(phase),0.,sin(phase))*(.7+.28*position.z)
            + vec3(1.32,.0,.51)*life;
          drift.y = origin.w*(.82-.815*life)+.084*sin(phase*3.);
          v = viewMatrix * vec4(origin.xyz+drift,1.);
          turning = vec2(phase*2.4,position.z);
          strength = smoothstep(.03,.22,life)*(1.-smoothstep(.78,1.,life))
            * (1.-smoothstep(9.,16.,distance(origin.xz,uFocus.xz)));
          gl_PointSize = clamp((42.+47.*position.x)*projectionMatrix[1][1] / max(1.,-v.z),1.,18.);
        }
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      varying vec2 turning;
      varying float strength;
      void main(){
        gl_FragColor = vec4(uTint, .8 * strength * (1. - smoothstep(.1,.5,length(gl_PointCoord-.5))));
        if (turning.x > 0.) {
          vec2 q = gl_PointCoord-.5;
          float a = cos(turning.x), b = sin(turning.x);
          q = mat2(a,b,-b,a)*q;
          q.y *= 1.22+.97*abs(a);
          float edge = length(q)+.27*q.x*q.y;
          vec3 petal = mix(vec3(.92,.24,.19),vec3(1.,.812,.698),turning.y*.7+q.x+.15);
          gl_FragColor = vec4(petal,strength*(1.-smoothstep(.29,.45,edge)));
        }
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo,mat);
  points.frustumCulled = false;
  points.raycast = () => {};
  scene.add(points);
  const revision = new InstanceRevision(), center = new THREE.Vector3();
  const update = (groups: ReadonlyMap<string,InstanceGroup>, active: boolean) => {
    if (capacity === count) return;
    center.copy(target).multiplyScalar(.25).floor().multiplyScalar(4);
    if (!revision.changed(groups,center,Number(active))) return;
    let n = count;
    const tree = groups.get('m:tree-peach');
    if (active && tree?.mesh.visible) {
      if (!tree.geo.boundingBox) tree.geo.computeBoundingBox();
      const h = tree.geo.boundingBox!.max.y, slots = tree.mesh.instanceMatrix.array;
      for (let i=0; i<tree.mesh.count && n<capacity; i++) {
        const x = slots[16*i+12]!, y = slots[16*i+13]!, z = slots[16*i+14]!;
        const height = h * slots[16*i+5]!;
        if (height <= 0 || (x-center.x)**2 + (z-center.z)**2 > 22**2) continue;
        for (let j=0; j<5 && n<capacity; j++) source.setXYZW(n++,x,y,z,height);
      }
    }
    geo.setDrawRange(0,n);
    if (n>count) source.needsUpdate = true;
  };
  return { update, dispose() { scene.remove(points); geo.dispose(); mat.dispose(); } };
}
