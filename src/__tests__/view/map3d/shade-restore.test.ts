import { expect, it } from 'vitest';
import * as THREE from 'three';
import { addLights, previewDaylight } from '../../../view/map3d/scene/environment';
import { defaultProfile, environments } from '../../../state/display/render-profile';
import { weather } from '../../../view/map3d/atmosphere/weather';
import { Presenter } from '../../../view/map3d/scene/presenter';
import { ContactLayer } from '../../../view/map3d/lighting/contact';
import type { InstanceGroup } from '../../../view/map3d/layers/object-layer';

it('limits grazing sun on rigid daylight receivers without reversing their shadow gradient', () => {
  addLights(new THREE.Scene());
  const light = THREE.ShaderChunk.lights_fragment_begin;
  const gate = '#if defined(HQ_RIGID_SUN) && NUM_DIR_LIGHTS == 1';
  const start = light.indexOf(gate);
  const end = light.indexOf('#endif',start);
  expect(start).toBeGreaterThan(light.indexOf('float shelter = (1.-visibility) * (1.-abs(up));'));
  expect(end).toBeLessThan(light.indexOf('directLight.color *= (1.084'));
  const term = light.slice(start,end);
  expect(term).toContain('if (directionalLights[0].color.g > 2.20)');
  const curve = /float reception = smoothstep\(([-.\d]+),([.\d]+),dot\(geometryNormal,directLight.direction\)\);/.exec(term)!;
  const gain = /visibility \*= mix\(([.\d]+),1\.,reception\);/.exec(term)!;
  const floor = Number(gain[1]);
  expect(Number(curve[1])).toBeLessThan(0);
  expect(Number(curve[2])).toBeGreaterThan(0);
  expect(Number(curve[2])).toBeLessThan(.5);
  expect(floor).toBeLessThan(.5);
  // For visibility v and reception scale k the colour coefficient is
  // a + (1-a)*v*k + b*(1-v)*(1-|up|). Its smallest slope occurs on
  // a vertical back face, and at v=0 the old deep shadow stays exact.
  const terms = /mix\(vec3\(([^)]+)\),vec3\(1\.\),visibility\)\s*\+ vec3\(([^)]+)\)\*shelter/.exec(light)!;
  const bounce = terms[2]!.split(',').map(Number);
  const slopes = terms[1]!.split(',').map((a,i)=>(1-Number(a))*floor-bounce[i]!);
  expect(slopes).toHaveLength(3);
  expect(Math.min(...slopes)).toBeGreaterThan(.1);
});

it('retains the shadow range, supports simultaneous scenes and restores the exact sun', () => {
  const scene = new THREE.Scene(), other = new THREE.Scene();
  const sun = addLights(scene), classic = addLights(other);
  const original = sun.position.clone();
  for (const environment of ['day', 'night', 'snow'] as const) {
    const stop = previewDaylight(scene, sun, { ...defaultProfile, environment, sky: false });
    expect(sun.position.x).toBeLessThan(0);
    expect(sun.position.length()).toBeCloseTo(original.length(), 9);
    expect(classic.position).toEqual(original);
    stop();
    expect(sun.position).toEqual(original);
    expect(scene.children.length).toBe(other.children.length);
  }
});

// Use the live gain in the density, cloud and receiver checks below.
function daylightFog(fog: string) {
  const edge = /float farVeil = max\(0\.,fogFactor-([\d.]+)\);/.exec(fog)!;
  const scale = /fogFactor -= \(([\d.]+)\+([\d.]+)\*farVeil\*farVeil\)\*clearAir\*clearAir;/.exec(fog)!;
  const start = Number(edge[1]), gain = Number(scale[1]), extra = Number(scale[2]);
  const weight = (f: number, band: number) => f - (gain + extra * Math.max(0, f - start) ** 2) * band;
  return { start, gain, weight };
}

it('keeps the foreground, horizon and weather intact when opening daylight haze', () => {
  addLights(new THREE.Scene());
  const fog = THREE.ShaderChunk.fog_fragment;
  addLights(new THREE.Scene());
  expect(THREE.ShaderChunk.fog_fragment).toBe(fog);
  expect(fog.match(/float clearAir/g)).toHaveLength(1);
  const start = fog.indexOf('#ifdef HQ_SUN');
  expect(start).toBeGreaterThan(fog.indexOf('float fogFactor = smoothstep('));
  const part = fog.slice(start, fog.indexOf('gl_FragColor.rgb'));
  expect(part.indexOf('float clearAir')).toBeGreaterThan(part.indexOf('float pierAir'));
  const gate = /#if NUM_DIR_LIGHTS > 0[^#]+directionalLights\[0\]\.color\.g > ([\d.]+)/.exec(part)!;
  const active = environments.filter(name =>
    new THREE.Color(weather[name].sun).multiplyScalar(weather[name].energy).g > Number(gate[1]));
  expect(active).toEqual(['day']);

  // Below the shoulder the original bound holds. For x = fog - start
  // in [0,r], the removed weight is gain*x²*(r-x)². Its maximum slope
  // magnitude is gain*r³/(3*sqrt(3)), so fog ordering cannot invert.
  const amount = /float clearAir = max\(0\.,fogFactor-([\d.]+)\)\*\(1\.-fogFactor\);/.exec(part)!;
  const { start: shoulder, gain, weight } = daylightFog(part);
  const threshold = Number(amount[1]), r = 1 - threshold;
  const mapped = (f: number) => weight(f, (Math.max(0, f - threshold) * (1 - f)) ** 2);
  expect(threshold).toBe(.10);
  expect(shoulder).toBe(.50);
  expect(part.match(/fogFactor -= [^;]*clearAir/g)).toHaveLength(1);
  expect(mapped(.10)).toBe(.10);
  expect(mapped(1)).toBe(1);
  expect(mapped(.50)).toBeCloseTo(.38, 4);
  expect(gain * r ** 4 / 16).toBeLessThan(.125);
  expect(gain * r ** 3 / (3 * Math.sqrt(3))).toBeLessThan(.43);
  // Check the full curve beyond the shoulder, including the return
  // to complete coverage. Its minimum slope must match the near bound.
  expect(mapped(.75)).toBeCloseTo(.5915625, 6);
  let low = Infinity, high = 0;
  for (let i = 1; i <= 4000; i++) {
    const slope = 4000 * (mapped(i / 4000) - mapped((i - 1) / 4000));
    low = Math.min(low, slope);
    high = Math.max(high, slope);
  }
  expect(low).toBeGreaterThan(.57);
  expect(high).toBeLessThan(2);
});

it('shades only scattered daylight with the existing world-space cloud field', () => {
  addLights(new THREE.Scene());
  const { lights_fragment_begin: light, fog_fragment: fog } = THREE.ShaderChunk;
  addLights(new THREE.Scene());
  expect(THREE.ShaderChunk.lights_fragment_begin).toBe(light);
  expect(light.match(/float petitCloud = 0\.;/g)).toHaveLength(1);
  expect(light).toContain('defined(HQ_SUN) && defined(USE_FOG) && !defined(FOG_EXP2) && defined(USE_SHADOWMAP)');
  expect(light).toContain('NUM_DIR_LIGHTS == 1 && NUM_DIR_LIGHT_SHADOWS == 1');
  expect(light.indexOf('float petitCloud')).toBeLessThan(light.indexOf('#pragma unroll_loop_start'));
  expect(light).toMatch(/float veil = smoothstep\([^;]+;\s*#ifdef PETIT_AERIAL_SHADE\s*petitCloud = veil;/);
  expect(fog).toContain('vec3 petitHaze = fogColor;');
  expect(fog).toMatch(/if \(directionalLights\[0\].color.g > 2\.20\) \{[^}]*petitHaze \*=/);
  expect(fog).toMatch(/petitHaze, fogFactor \);\s*#else\s*gl_FragColor.rgb = mix\( gl_FragColor.rgb, fogColor, fogFactor \);/);
  expect(fog).not.toMatch(/texture\w*\(|discard|fogColor\s*[*+/-]?=/);

  // A shaded air column should never get darker with increasing optical
  // depth. Intermediate cloud amounts interpolate the two endpoints.
  const channels = /petitHaze \*= 1\.-vec3\(([^)]+)\)\*\(petitCloud\*clearAir\*clearAir\);/.exec(fog)!;
  const { weight: remap } = daylightFog(fog);
  const coefficients = channels[1]!.split(',').map(Number);
  expect(coefficients).toHaveLength(3);
  expect(coefficients[0]!).toBeGreaterThan(coefficients[1]!);
  expect(coefficients[1]!).toBeGreaterThan(coefficients[2]!);
  for (const k of coefficients) {
    let slope = Infinity, previous = 0, peak = 0;
    for (let i = 1; i <= 1000; i++) {
      const f = i / 1000, band = (Math.max(0, f - .10) * (1 - f)) ** 2;
      const weight = remap(f, band);
      const shaded = weight * (1 - k * band);
      slope = Math.min(slope, 1000 * (shaded - previous));
      if (i <= 100 || i === 1000) expect(shaded).toBe(weight);
      previous = shaded;
      peak = Math.max(peak, k * band);
    }
    expect(slope).toBeGreaterThan(.24);
    expect(peak).toBeGreaterThan(.18);
    expect(peak).toBeLessThan(.28);
  }
});

it('keeps daylight in-scattering ordered in cast shadows and on backlit faces', () => {
  addLights(new THREE.Scene());
  const { lights_fragment_begin: light, fog_fragment: fog } = THREE.ShaderChunk;
  expect(light.match(/float petitShelter = 0\.;/g)).toHaveLength(1);
  expect(light).toMatch(/#ifdef PETIT_AERIAL_SHADE[^#]*petitShelter = 1\.-visibility\*smoothstep\(-\.29,\.90,dot\(geometryNormal,directLight.direction\)\);/);
  expect(fog).toMatch(/if \(directionalLights\[0\].color.g > 2\.20\) \{\s*[^}]*#ifdef PETIT_AERIAL_SHADE[^}]*float localAir = clearAir\*\(1\.-fogFactor\);/);
  const curve = /petitHaze \*= 1\.-mix\(([\d.]+),([\d.]+),petitCloud\)\*petitShelter\*localAir\*localAir;/.exec(fog)!;
  const cloudScale = /petitHaze \*= 1\.-vec3\(([^)]+)\)/.exec(fog)![1]!.split(',').map(Number);
  const { weight: remap } = daylightFog(fog);
  const sun = Number(curve[1]), shade = Number(curve[2]);
  expect(sun).toBeGreaterThan(shade);
  // Partial visibility is a convex combination of open and sheltered air.
  let slope = Infinity, peak = 0;
  for (const k of cloudScale) for (let j = 0; j <= 16; j++) {
    const cloud = j / 16, gain = sun + (shade - sun) * cloud;
    let previous = 0;
    for (let i = 1; i <= 2000; i++) {
      const f = i / 2000, band = (Math.max(0, f - .10) * (1 - f)) ** 2;
      const transmissionLoss = remap(f, band);
      const open = transmissionLoss * (1 - k * cloud * band);
      const loss = gain * band * (1 - transmissionLoss) ** 2;
      const sheltered = open * (1 - loss);
      if (i === 200 || i === 2000) expect(sheltered).toBe(open);
      slope = Math.min(slope, 2000 * (sheltered - previous));
      peak = Math.max(peak, loss);
      previous = sheltered;
    }
  }
  expect(shade).toBeGreaterThan(0);
  expect(slope).toBeGreaterThan(.075);
  expect(peak).toBeGreaterThan(.30);
  expect(peak).toBeLessThan(.35);
});

it('primes only the target lights without drawing an extra full frame or compiling hidden meshes', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  addLights(scene);
  const renderer = {
    shadowMap: { enabled: true },
    compile(source: THREE.Object3D, eye: THREE.Camera, target: THREE.Scene) {
      expect(source.children).toHaveLength(0);
      expect(eye).toBe(camera);
      expect(target).toBe(scene);
      primes++;
    },
  };
  let primes = 0;
  const presenter = { renderer, msaaTarget: {} } as unknown as Presenter;
  Presenter.prototype.primeLightState.call(presenter, scene, camera);
  renderer.shadowMap.enabled = false;
  Presenter.prototype.primeLightState.call(presenter, scene, camera);
  expect(primes).toBe(1);
});

it('combines aligned fills without changing their linear radiance or the restored palette', () => {
  const scene = new THREE.Scene(), sun = addLights(scene);
  const fills = () => scene.children.filter((light): light is THREE.HemisphereLight => light instanceof THREE.HemisphereLight);
  const initial = fills()[0]!.clone();
  const sample = (light: THREE.HemisphereLight, up: number) =>
    light.groundColor.clone().lerp(light.color, up).multiplyScalar(light.intensity);
  for (const environment of environments) {
    const palette = weather[environment];
    const bounce = new THREE.HemisphereLight(palette.skyFill, palette.bounce, palette.fill);
    const restore = previewDaylight(scene, sun, { ...defaultProfile, environment, sky: false });
    expect(fills()).toHaveLength(1);
    const combined = fills()[0]!;
    for (const up of [0, .31, .5, 1]) {
      const expected = sample(initial, up).multiplyScalar(palette.ambient).add(sample(bounce, up));
      const actual = sample(combined, up);
      for (const k of ['r','g','b'] as const) expect(actual[k]).toBeCloseTo(expected[k], 12);
    }
    restore();
    expect(combined.intensity).toBe(initial.intensity);
    expect(combined.color).toEqual(initial.color);
    expect(combined.groundColor).toEqual(initial.groundColor);
  }
  fills()[0]!.position.set(1, 1, 0);
  const restore = previewDaylight(scene, sun, { ...defaultProfile, sky: false });
  expect(fills()).toHaveLength(2);
  restore();
  expect(fills()).toHaveLength(1);
});

it('uses the visible footprint for contacts, independently of scale and without picking faces', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const geo = new THREE.BoxGeometry(4, 2, 3), mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 2);
  mesh.setMatrixAt(1,new THREE.Matrix4().makeScale(0,0,0));
  const group: InstanceGroup = { geo, mesh, capacity: 2, isModel: true, instances: [], boundsStale: false };
  const list = new Map(['m:tree-apple','m:bridge-plank','m:building-home'].map(k => [k,group]));
  contacts.update(list, new THREE.Vector3(), true);
  const footprints = scene.children[0] as THREE.InstancedMesh;
  // One tree, a projected deck plus its two abutments, and one house.
  expect(footprints.count).toBe(5);
  expect(Array.from(footprints.geometry.getAttribute('footprint').array.slice(0,5))).toEqual([0,1,32,32,2]);
  const deck = new THREE.Matrix4();
  footprints.getMatrixAt(1, deck);
  expect(deck.elements[12]).toBeGreaterThan(.2);
  expect(deck.elements[14]).toBeLessThan(0);
  expect(deck.elements[14] / deck.elements[12]).toBeCloseTo(.23 / -.94);
  expect(deck.elements[13]).toBeGreaterThan(-.28);
  const ray = new THREE.Raycaster(new THREE.Vector3(0,2,0),new THREE.Vector3(0,-1,0));
  expect(ray.intersectObject(footprints)).toEqual([]);
  list.set('m:outdoor-rustic-wooden-fence|N',group);
  list.set('m:decoration-laneway-streetlamp',group);
  contacts.update(list, new THREE.Vector3(), true, true);
  expect(footprints.count).toBe(8);
  expect(Array.from(footprints.geometry.getAttribute('footprint').array.slice(5,8))).toEqual([3,4,0]);
  contacts.update(list, new THREE.Vector3(), true);
  expect(footprints.count).toBe(8);
  expect(footprints.geometry.getAttribute('footprint').getX(6)).toBe(5);
  const stem = new THREE.Matrix4();
  footprints.getMatrixAt(6, stem);
  expect(stem.elements[12]).toBeCloseTo(.94 / 2.46);
  expect(stem.elements[14]).toBeCloseTo(-.23 / 2.46);
  list.set('m:furniture-sunflower-lounger', group);
  contacts.update(list, new THREE.Vector3(), true);
  expect(footprints.count).toBe(9);
  expect(footprints.geometry.getAttribute('footprint').getX(8)).toBe(7);
  list.set('m:furniture-park-bench', group);
  list.set('m:flower-rose', group);
  contacts.update(list, new THREE.Vector3(), true);
  expect(Array.from(footprints.geometry.getAttribute('footprint').array.slice(9,11))).toEqual([9,10]);
  footprints.getMatrixAt(9, deck);
  expect(deck.elements[13]).toBeGreaterThan(.02);
  contacts.update(list, new THREE.Vector3(), false);
  expect(footprints.count).toBe(0);
  contacts.dispose();
  expect(scene.children).toHaveLength(0);
  mesh.dispose();
  geo.dispose();
  mat.dispose();
});

it('does not upload identical contact slots while the wind moves, but follows a changed slot', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshBasicMaterial(), 1);
  const groups = new Map([['m:tree-apple', { mesh, geo:mesh.geometry, capacity: 1, isModel: true, instances: [], boundsStale: false } satisfies InstanceGroup]]);
  const focus = new THREE.Vector3();
  contacts.update(groups,focus,true);
  const footprints = scene.children[0] as THREE.InstancedMesh;
  const before = footprints.instanceMatrix.version;
  contacts.update(groups,focus,true);
  expect(footprints.instanceMatrix.version).toBe(before);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(12,0,1));
  mesh.instanceMatrix.needsUpdate = true;
  contacts.update(groups,focus,true);
  expect(footprints.instanceMatrix.version).toBeGreaterThan(before);
  expect(footprints.instanceMatrix.array[12]).toBe(12);
  mesh.visible = false;
  contacts.update(groups,focus,true);
  expect(footprints.count).toBe(0);
  contacts.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
  mesh.dispose();
});

it('moves nearby leaf shadows without a second upload and drops them at night or with wind off', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(30,0,0));
  const group: InstanceGroup = { mesh, geo: mesh.geometry, capacity: 2, isModel: true, instances: [], boundsStale: false };
  const groups = new Map([['m:tree-apple',group],['m:flower-rose',group]]);
  const focus = new THREE.Vector3();
  const batch = scene.children[0] as THREE.InstancedMesh;
  contacts.setBreeze(1,true);
  contacts.update(groups,focus,true);
  expect(batch.count).toBe(6);
  expect(Array.from(batch.geometry.getAttribute('footprint').array.slice(0,6))).toEqual([11,0,0,12,10,10]);
  const revision = batch.instanceMatrix.version;
  contacts.setBreeze(2,true);
  contacts.update(groups,focus,true);
  expect(batch.instanceMatrix.version).toBe(revision);
  contacts.update(groups,focus,true,true);
  expect(batch.count).toBe(4);
  contacts.setBreeze(2,false);
  contacts.update(groups,focus,true);
  expect(batch.count).toBe(4);
  contacts.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
  mesh.dispose();
});

it('follows the cabin door under rotation and separates the ground plinth from the roof', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -1.5,0,-.7, 1.5,0,1.7, -2.5,3,-1.2, 2.5,3,2.2, 0,0,-1.1,
  ],3));
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 1);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(5,1,3));
  const group = {mesh, geo, capacity:1, isModel:true, instances:[], boundsStale:false};
  const groups = new Map([['m:building-pine-cabin',group]]);
  contacts.update(groups,new THREE.Vector3(),true);
  const batch = scene.children[0] as THREE.InstancedMesh;
  expect(batch.count).toBe(1);
  const alternate = geo.clone();
  // Three r169 shares userData across BufferGeometry clones.
  alternate.userData = { ...geo.userData, cabinLanding: true };
  expect(geo.userData.cabinLanding).toBeUndefined();
  mesh.geometry = alternate;
  contacts.update(groups,new THREE.Vector3(),true);
  expect(batch.count).toBe(2);
  const landing = new THREE.Matrix4(), base = new THREE.Matrix4();
  batch.getMatrixAt(0,landing);
  batch.getMatrixAt(1,base);
  expect(landing.elements[12]).toBeCloseTo(5-1.575);
  expect(base.elements[12]).toBeCloseTo(5+.5);
  expect(base.elements[13]).toBeGreaterThan(1.02);
  expect(Math.abs(base.elements[2])).toBeCloseTo(3+1.06);
  mesh.geometry = geo;
  contacts.update(groups,new THREE.Vector3(),true);
  expect(batch.count).toBe(1);
  alternate.dispose();
  contacts.dispose();
  mesh.dispose();
  mesh.material.dispose();
  geo.dispose();
});

it('retains the orchard aspect and packs district bases into the same contact draw', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const geo = new THREE.BoxGeometry(3,4,2).translate(0,2,0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 1);
  mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(.8,.75,1));
  const group = {mesh, geo, capacity:1, isModel:true, instances:[], boundsStale:false};
  const keys = ['tree-mango', 'decoration-moonlit-crane-plum-pavilion', 'decoration-sprouting-star-large-planter',
    'greenery-colorful-daisy-box', 'furniture-afternoon-garden-table', 'outdoor-rustic-wooden-fence|lone|-'];
  const groups = new Map(keys.map(key => ['m:'+key, group] as const));
  contacts.setBreeze(1,true);
  contacts.update(groups,new THREE.Vector3(),true);
  expect(scene.children).toHaveLength(1);
  const batch = scene.children[0] as THREE.InstancedMesh;
  expect(batch.count).toBe(7);
  expect(Array.from(batch.geometry.getAttribute('footprint').array.slice(0,7))).toEqual([11,0,15,16,17,18,19]);
  const fringe = new THREE.Matrix4();
  batch.getMatrixAt(0,fringe);
  expect(fringe.elements[0]/fringe.elements[10]).toBeCloseTo(.8);
  expect(fringe.elements[5]).toBeCloseTo(.654*4*.75);
  contacts.dispose();
  mesh.dispose();
  mesh.material.dispose();
  geo.dispose();
});

it('keeps tent, fire and display contacts in the existing unpickable batch', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const geo = new THREE.BoxGeometry(), mat = new THREE.MeshBasicMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  const names = ['decoration-wildwood-bonfire','decoration-meadow-nap-tent','decoration-floradise-tent',
    'furniture-food-stall','furniture-bazaar-stall','furniture-daisy-flower-stand'];
  const group: InstanceGroup = { geo, mesh, capacity:1, isModel:true, instances:[], boundsStale:false };
  const groups = new Map(names.map(name=>['m:'+name, group]));
  const focus = new THREE.Vector3();
  contacts.update(groups,focus,true);
  expect(scene.children).toHaveLength(1);
  const batch = scene.children[0] as THREE.InstancedMesh;
  const kind = batch.geometry.getAttribute('footprint');
  expect(Array.from(kind.array.slice(0,batch.count))).toEqual([20,22,23,24,24,25]);
  const shader = batch.material as THREE.ShaderMaterial;
  contacts.setBreeze(2, false, true);
  expect(shader.uniforms.uFireTime!.value).toBe(2);
  expect(shader.uniforms.uBreeze!.value.y).toBe(0);
  contacts.setBreeze(3, false);
  expect(shader.uniforms.uFireTime!.value).toBe(0);
  expect(shader.vertexShader).toContain('uFireTime + seed*8.');
  expect(shader.vertexShader).toContain('float pulse = .89+.08*rise+.067*sin(8.7*clock);');
  expect(shader.fragmentShader).toContain('length(coord-vPatch.xy)');
  // Sample the open end of the frame, 1.22 cells from the glow centre
  // on a 3.92-cell-wide footprint. Check the actual shader coefficients.
  const frame = new THREE.Matrix4();
  batch.getMatrixAt(0,frame);
  const distance = 1.22*2/frame.elements[10];
  const falloff = /float heat = 1\.-smoothstep\(([\d.]+),([\d.]+)\+([\d.]+)\*vGust,/.exec(shader.fragmentShader)!;
  const day = /float light = heat \* \(shape == 21\. \? [^:]+: ([\d.]+)\+([\d.]+)\*vGust/.exec(shader.fragmentShader)!;
  const radius = (gust: number) => Number(falloff[2])+Number(falloff[3])*gust;
  const spill = (gust: number) => (Number(day[1])+Number(day[2])*gust) *
    (1-THREE.MathUtils.smoothstep(distance,Number(falloff[1]),radius(gust)));
  expect(spill(0)).toBeLessThan(.025);
  expect(spill(1)-spill(0)).toBeGreaterThan(.22);
  expect(spill(1)).toBeLessThan(.30);
  expect(radius(1)+.049).toBeLessThan(1);
  contacts.update(groups,focus,true,true);
  expect(kind.getX(0)).toBe(21);
  expect(new THREE.Raycaster(new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0)).intersectObject(batch)).toEqual([]);
  mesh.visible = false;
  contacts.update(groups,focus,true,true);
  expect(batch.count).toBe(0);
  contacts.dispose();
  mesh.dispose();
  mat.dispose();
  geo.dispose();
});

it('skips only the final HQ canvas clear and restores the setting after a failed copy', () => {
  const scene = new THREE.Scene(), copyScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(), sun = new THREE.DirectionalLight();
  const msaaTarget = {};
  const passes: [string,boolean][] = [];
  let fail = false, target: object | null = null;
  const renderer = {
    autoClear: true,
    info: { render: { calls: 10, triangles: 12 } },
    setRenderTarget(next: object | null) { target = next; },
    render(input: THREE.Scene) {
      expect(target).toBeNull();
      passes.push([input === copyScene ? 'copy' : 'lite', renderer.autoClear]);
      if (fail) throw new Error('copy interrupted');
    },
  };
  const backdrop = { draw() {
    expect(target).toBe(msaaTarget);
    passes.push(['scene',renderer.autoClear]);
  } };
  const scope = { renderer, msaaTarget, copyScene, backdrop, preview: true };
  const draw = () => Presenter.prototype.present.call(scope as unknown as Presenter,scene,camera,sun);
  draw();
  expect(renderer.autoClear).toBe(true);
  scope.preview = false;
  draw();
  scope.preview = true;
  renderer.autoClear = false;
  draw();
  expect(renderer.autoClear).toBe(false);
  renderer.autoClear = true;
  fail = true;
  expect(draw).toThrow('copy interrupted');
  expect(renderer.autoClear).toBe(true);
  const lite = { renderer, preview: true } as unknown as Presenter;
  fail = false;
  Presenter.prototype.present.call(lite, scene, camera, sun);
  expect(passes).toEqual([
    ['scene',true],['copy',false],
    ['scene',true],['copy',true],
    ['scene',false],['copy',false],
    ['scene',true],['copy',false],
    ['lite',true],
  ]);
});
