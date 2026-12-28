import * as THREE from 'three';
import type { RenderProfile } from '../../../state/display/render-profile';
import { daylight } from '../render-profiles/daylight';

export const weather = {
  day: { ...daylight, ambient: 1, cloud: '#ffffffa0' },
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
  const ramp = c.createLinearGradient(0, 0, 0, 285);
  ramp.addColorStop(0, palette.sky);
  ramp.addColorStop(1, palette.horizon);
  c.fillStyle = ramp;
  c.fillRect(0,0,1024,512);
  if (env === 'night') {
    c.fillStyle = '#fff6cb';
    for (let i = 1; i <= 180; i++) c.fillRect(1024 * random(i), 208 * random(-i), 1.35, 1.35);
  }
  c.fillStyle = palette.cloud;
  for (let i = 1; i <= 7; i++) {
    const x = (i - .5) * 147 + 62 * (random(i) - .5), y = 159 * random(-i);
    const scale = .38 + .82 * random(i * 42);
    c.beginPath();
    for (let j = -4; j <= 4; j++) {
      const r = scale * (25 - 4 * Math.abs(j)) * (.65 + random(j + i * 38) * .55);
      const cx = x + (14 + random(i * 29) * 7) * j * scale;
      const cy = y + .38 * (25 * scale - r);
      c.moveTo(cx + r * 1.65, cy);
      c.ellipse(cx, cy, r * 1.65, r * .8, 0, 0, 2 * Math.PI);
    }
    c.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Small, deterministic field near the focus. No raycast targets or per-frame buffer uploads. */
export function particles(scene: THREE.Scene, time: THREE.IUniform<number>, profile: RenderProfile,
  target: THREE.Vector3): () => void {
  const snow = profile.environment === 'snow';
  const night = profile.environment === 'night';
  const count = (snow ? 1250 : 115) * (profile.ultra ? 2 : 1);
  const data = Float32Array.from({length: count * 3}, (_, i) => random(i));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uFocus: {value: target}, uSnow: { value: snow ? 1 : 0 },
      uTint: {value: new THREE.Color(night ? 0xffea82 : 0xfffdef)} },
    vertexShader: `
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
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      varying float strength;
      void main(){
        gl_FragColor = vec4(uTint, .8 * strength * (1. - smoothstep(.1,.5,length(gl_PointCoord-.5))));
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo,mat);
  points.frustumCulled = false;
  points.raycast = () => {};
  scene.add(points);
  return () => { scene.remove(points); geo.dispose(); mat.dispose(); };
}
