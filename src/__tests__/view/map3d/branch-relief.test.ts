import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState } from '../../_support/map-state';
import { getSpec, loadModels, modeledIds } from '../../../view/map3d/models/registry';
import { modelGeometry } from '../../../view/map3d/models/build-model';
import { catalogTree } from '../../../view/map3d/vegetation/catalog-tree';
import { VegetationLayer } from '../../../view/map3d/vegetation/layer';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';

const ids = ['tree-ginkgo','tree-apple','tree-mango','tree-plum'];

it.each(['full','lite'] as const)('keeps %s root and fold selectors off fruit and on homogeneous triangles', async quality => {
  await loadModels(ids);
  for (const id of ids) {
    const source = modelGeometry(id,quality)!;
    const g = catalogTree(source,id);
    const paint = g.getAttribute('aLeafPaint'), light = g.getAttribute('aTreeLight');
    const color = g.getAttribute('color'), flex = g.getAttribute('aFlex'), pos = g.getAttribute('position');
    const axis = g.getAttribute('aCrownAxis');
    const parts = getSpec(id)!.parts;
    const wood = new Set(parts.filter(p=>p.shape==='cylinder').map(p=>new THREE.Color(p.color).getHex()));
    const leaves = new Set(parts.filter(p=>p.shape==='petal').map(p=>new THREE.Color(p.color).getHex()));
    const swatch = new THREE.Color();
    let roots = 0, stems = 0, sides = 0, fruit = 0, mixed = 0, bad = 0;
    const indices = g.index;
    const height = g.boundingBox!.max.y - g.boundingBox!.min.y;
    let face = -1;
    for (let corner = 0; corner < (indices?.count ?? pos.count); corner++) {
      const i = indices?.getX(corner) ?? corner;
      const rgb = swatch.setRGB(color.getX(i),color.getY(i),color.getZ(i)).getHex();
      const family = paint.getY(i);
      // Match the existing warm-fruit exclusion before filtering wood.
      const mask = family < -1.5 && color.getY(i) < color.getX(i) ? 0 : paint.getZ(i);
      const stem = family < -.5 && light.getZ(i) > .5 && mask === 0 && light.getY(i) === 0;
      const leaf = family < -.5 && mask > 0 && light.getY(i) === 0;
      if (wood.has(rgb) !== stem || leaves.has(rgb) !== leaf || (stem && leaf)) bad++;
      const channel = stem ? 2 : leaf ? 1 : 0;
      if (corner%3 === 0) face = channel;
      if (face !== channel) mixed++;
      if (stem) {
        stems++;
        const h = Math.sqrt(flex.getX(i)/.092);
        if (Math.abs(h - (pos.getY(i)-g.boundingBox!.min.y)/height) > 1e-5) bad++;
        if (h === 0) roots++;
      } else if (leaf) {
        if (Math.abs(axis.getY(i)) < .5) sides++;
      } else fruit++;
    }
    expect({bad,mixed},id).toEqual({bad:0,mixed:0});
    expect(Math.min(roots,stems,sides),id).toBeGreaterThan(0);
    if (id !== 'tree-ginkgo') expect(fruit,id).toBeGreaterThan(0);
    for (const key of ['color','position','normal']) {
      expect(g.getAttribute(key).array).toEqual(source.getAttribute(key).array);
    }
    g.dispose();
  }
});

it.each(['full','lite'] as const)('isolates the %s bark height channel from all leaf and fruit shading', async quality => {
  const trees = modeledIds().filter(id => id.startsWith('tree-'));
  await loadModels(trees);
  const swatch = new THREE.Color();
  let crossings = 0;
  for (const id of trees) {
    const g = catalogTree(modelGeometry(id,quality)!,id);
    const wood = g.getAttribute('aTreeLight'), paint = g.getAttribute('aLeafPaint');
    const pos = g.getAttribute('position'), flex = g.getAttribute('aFlex'), color = g.getAttribute('color');
    const stems = new Set(getSpec(id)!.parts.filter(p => p.shape === 'cylinder').map(p => new THREE.Color(p.color).getHex()));
    let mixed = 0, invalid = 0, count = 0, low = 0;
    for (let k = 0; k < (g.index?.count ?? pos.count); k++) {
      const i = g.index?.getX(k) ?? k;
      if (wood.getZ(i) > .5) {
        count++;
        if (paint.getZ(i) !== 0 || wood.getY(i) !== 0) invalid++;
        const y = pos.getY(i);
        if (y < .38) low++;
        // A warm petal can carry the wood flag high in the crown.
        // Neither the side gradient nor contact may reach that petal.
        if (y < .38 || flex.getX(i) < .01) {
          const rgb = swatch.setRGB(color.getX(i),color.getY(i),color.getZ(i)).getHex();
          if (!stems.has(rgb) || y < 0) invalid++;
        }
      }
      if (k%3 === 2) {
        if (count !== 0 && count !== 3) mixed++;
        if (low > 0 && low < 3) crossings++;
        count = low = 0;
      }
    }
    expect({invalid,mixed},id).toEqual({invalid:0,mixed:0});
    g.dispose();
  }
  expect(crossings).toBeGreaterThan(0);
});

it('bounds the bark response even at the darkest root', () => {
  const contact = (height: number) => 3.6 * Math.min(0,height-.38)**2;
  const shelter = -contact(0);
  expect(.78+.45*shelter).toBeGreaterThan(.54);
  expect(.38-.23*(1-shelter)).toBeGreaterThan(0);
  expect(contact(.19)).toBeCloseTo(contact(0)/4);
  expect(contact(.38)).toBe(0);
  expect(contact(2)).toBe(0);
});

it('bounds the gain of an inward facing lip', () => {
  const gain = (sideLight: number, y: number, fold: number, gap: number) =>
    1-.57*(1-y*y)*(.56*fold+.44*(1-gap))*(.70-.60*sideLight);
  expect(gain(-.5,0,1,0)).toBeCloseTo(.43);
  expect(gain(.5,0,1,0)).toBeGreaterThan(gain(-.5,0,1,0));
  expect(gain(-.5,0,0,1)).toBe(1);
  expect(gain(-.5,1,1,0)).toBe(1);
  expect(gain(-.5,-1,1,0)).toBe(1);
});

it('keeps relief local to the dry-day catalogue pass and the original three texture taps', async () => {
  const models = [...ids,'tree-peach','tree-fir'];
  await loadModels(models);
  const stock = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const groups = new Map(models.map(id=>{
    const geo = modelGeometry(id)!;
    const mesh = new THREE.InstancedMesh(geo,stock,1);
    mesh.name = 'm:'+id;
    mesh.setMatrixAt(0,new THREE.Matrix4());
    const group = {geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false};
    return [mesh.name,group] as const;
  }));
  const sun = new THREE.DirectionalLight();
  sun.position.set(-.94,1.23,.23);
  const update = (daySun?: THREE.DirectionalLight,snow=false) =>
    layer.update(makeState(),groups,new THREE.Vector3(),12,{trees:true,wind:true,grass:false,daySun,snow});
  update(sun);
  for (const {mesh} of groups.values()) {
    const shader = {...THREE.ShaderLib.lambert, uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
    mesh.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    const v = shader.vertexShader, f = shader.fragmentShader;
    expect(mesh.material.customProgramCacheKey()).toMatch(/^vegetation-v36-/);
    const sunlit = v.slice(v.indexOf('if (uCrownSun.y > 0.)'),v.indexOf('#include <morphtarget_vertex>'));
    const bark = sunlit.slice(sunlit.indexOf('if (uSnowDust == 0. && vTreeLight.z > .5) {'));
    expect(bark).toContain('vBranch.w = position.y-.38;');
    expect(bark).toContain('float stem = 1.-smoothstep(.001,.01,aFlex);');
    expect(bark).toContain('clamp(vTreeLight.x + stem*(.94*sideLight-.055),0.,1.)');
    expect(f).toMatch(/if \(vTreeLight.z > \.5\) \{[^}]*float root = min\(0\.,vBranch.w\);\s*shelter -= 3\.6\*root\*root;/);
    expect(f.match(/texture2D\(uLeafPaint,/g)).toHaveLength(3);
    const dry = v.indexOf('if (uCrownSun.y > 0. && uSnowDust == 0.');
    expect(dry).toBeGreaterThan(v.indexOf('vLeafPaint.z = 0.;'));
    expect(v.indexOf('cleft = vLeafPaint.z * side')).toBeGreaterThan(dry);
    expect(v).toContain('vLeafPaint.x -= .57*cleft*(.70-.60*sideLight)*(1.+vLeafPaint.x);');
    expect(f).not.toContain('cleft');
    update();
    expect(shader.uniforms.uCrownSun!.value).toEqual(new THREE.Vector3());
    update(sun,true);
    expect(shader.uniforms.uSnowDust!.value).toBe(1);
    update(sun);
    expect(shader.uniforms.uSnowDust!.value).toBe(0);
  }
  layer.dispose();
  for (const {mesh,geo} of groups.values()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(stock);
    mesh.dispose();
  }
  stock.dispose();
});
