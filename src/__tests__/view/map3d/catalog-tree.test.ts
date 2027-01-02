import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState } from '../../_support/map-state';
import { weather } from '../../../view/map3d/atmosphere/weather';
import { defaultProfile, readProfile } from '../../../state/display/render-profile';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';
import { modelGeometry } from '../../../view/map3d/models/build-model';
import { crownLight, leafPaint } from '../../../view/map3d/vegetation/leaves';
import { VegetationLayer } from '../../../view/map3d/vegetation/layer';
import { catalogTree } from '../../../view/map3d/vegetation/catalog-tree';
import { createProximityFade, ensureFadeRadius } from '../../../view/map3d/draw/proximity-fade';
import { writeInstance } from '../../../view/map3d/layers/object-layer';

function stockTreeMaterial() {
  return new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
}

it('picks the inside of the original fir trunk in both the fading and solid colour passes', async () => {
  await loadModels(['tree-fir']);
  const geo = modelGeometry('tree-fir')!.clone();
  ensureFadeRadius(geo);
  const stock = stockTreeMaterial();
  const mesh = new THREE.InstancedMesh(geo,stock,1);
  mesh.name = 'm:tree-fir';
  mesh.setMatrixAt(0,new THREE.Matrix4());
  const group = { geo, mesh, isModel: true, capacity: 1, instances: [], boundsStale: false };
  const groups = new Map([[mesh.name,group]]);
  const layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const camera = new THREE.PerspectiveCamera();
  const ray = new THREE.Raycaster(new THREE.Vector3(0,.22,0),new THREE.Vector3(.93,0,.37).normalize());
  const inside = ray.intersectObject(mesh,false)[0]!;
  expect(inside.face!.normal.dot(ray.ray.direction)).toBeGreaterThan(0);
  const update = (z: number) => {
    camera.position.set(0,.22,z);
    layer.update(makeState(),groups,new THREE.Vector3(),12,{camera,trees:true,grass:false,wind:false});
    const hit = ray.intersectObject(mesh,false)[0]!;
    expect(hit.instanceId).toBe(0);
    expect(hit.faceIndex).toBe(inside.faceIndex);
    expect(hit.distance).toBeCloseTo(inside.distance,7);
    expect(mesh.material.side).toBe(stock.side);
    expect(mesh.material.shadowSide).toBe(stock.shadowSide);
    expect(mesh.material.flatShading).toBe(true);
    expect(hit.normal?.distanceTo(inside.normal!)).toBeLessThan(1e-6);
    expect(mesh.customDepthMaterial).toBeInstanceOf(THREE.MeshDepthMaterial);
    return mesh.material;
  };
  const near = update(0), far = update(50);
  expect(near).not.toBe(far);
  expect(update(0)).toBe(near);
  layer.dispose();
  expect(mesh.material).toBe(stock);
  expect(mesh.customDepthMaterial).toBeUndefined();
  geo.dispose();
  stock.dispose();
  mesh.dispose();
});

it('leaves custom tree surfaces alone, including a live replacement or an edited source', async () => {
  await loadModels(['tree-apple']);
  const geo = modelGeometry('tree-apple')!;
  const stock = stockTreeMaterial(), custom = stockTreeMaterial();
  const mesh = new THREE.InstancedMesh(geo,custom,1);
  mesh.name = 'm:tree-apple';
  const groups = new Map([[mesh.name,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
  const layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const state = makeState();
  const update = () => layer.update(state,groups,new THREE.Vector3(),12,{trees:true,grass:false,wind:true});
  const before = mesh.onBeforeRender;
  const unchanged = (surface: THREE.Material) => {
    update();
    expect(mesh.material).toBe(surface);
    expect(mesh.geometry).toBe(geo);
    expect(mesh.onBeforeRender).toBe(before);
    expect(mesh.customDepthMaterial).toBeUndefined();
  };
  // One slot at a time: an envMap would mask a missed specularMap guard.
  const texture = new THREE.Texture();
  for (const slot of ['map','lightMap','aoMap','emissiveMap','bumpMap','normalMap',
    'displacementMap','specularMap','alphaMap','envMap'] as const) {
    custom[slot] = texture;
    unchanged(custom);
    expect(mesh.material[slot],slot).toBe(texture);
    custom[slot] = null;
  }
  custom.side = THREE.FrontSide;
  unchanged(custom);
  custom.side = THREE.DoubleSide;
  custom.flatShading = false;
  unchanged(custom);
  mesh.material = stock;
  update();
  expect(mesh.geometry.hasAttribute('aCrownAxis')).toBe(true);
  mesh.material = custom;
  unchanged(custom);
  mesh.material = stock;
  update();
  // Editing the source while its canopy is active must also release the
  // derived geometry and shadow pass. Removing the map restores stock HQ.
  stock.specularMap = texture;
  unchanged(stock);
  expect(mesh.material.specularMap).toBe(texture);
  stock.specularMap = null;
  update();
  expect(mesh.geometry.hasAttribute('aCrownAxis')).toBe(true);
  expect(mesh.customDepthMaterial).toBeInstanceOf(THREE.MeshDepthMaterial);
  // Changing an otherwise eligible material in place must not reveal
  // colour or triangles which the editor intentionally hid.
  for (const state of ['visible','colorWrite','depthWrite','depthTest','wireframe','alphaHash'] as const) {
    const initial = stock[state];
    stock[state] = !initial;
    unchanged(stock);
    stock[state] = initial;
    update();
    expect(mesh.geometry.hasAttribute('aCrownAxis')).toBe(true);
  }
  stock.flatShading = false;
  unchanged(stock);
  layer.dispose();
  texture.dispose();
  mesh.dispose();
  stock.dispose();
  custom.dispose();
});

it('reuses identical corners of coplanar triangles but never across a sharp face', () => {
  // A stock bough may have no coplanar faces. This fixture has a
  // shared diagonal on each face, and hard edges between faces.
  const box = new THREE.BoxGeometry();
  const geo = box.toNonIndexed();
  box.dispose();
  const p = geo.getAttribute('position');
  geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3).fill(1),3));
  const canopy = catalogTree(geo,'tree-fir');
  const indices = canopy.index!.array;
  expect(new Set(indices).size).toBeLessThan(p.count);
  const n = geo.getAttribute('normal');
  expect(indices.every((j,i) => n.getX(i) === n.getX(j) && n.getY(i) === n.getY(j) && n.getZ(i) === n.getZ(j))).toBe(true);
  canopy.dispose();
  geo.dispose();
});

it('requires an explicit opt-in for alternative meshes even when loading an older preset', () => {
  expect(defaultProfile.remodel).toBe(false);
  expect(readProfile('{"trees":true,"ultra":true}').remodel).toBe(false);
  expect(readProfile('{"remodel":"true"}').remodel).toBe(false);
  expect(readProfile('{"remodel":true}').remodel).toBe(true);
});

it('preserves the catalog triangles, palette and instance pose across zoom and model switches', async () => {
  const ids = ['tree-fir','tree-ginkgo','tree-mango','tree-flame','tree-apple','tree-plum','tree-peach',
    'tree-avocado','tree-baobab','tree-dragonblood','tree-welcoming-pine','tree-bamboo','tree-cactus'];
  await loadModels(ids);
  const layer = new VegetationLayer(new THREE.Scene(), createProximityFade(), { value: 0 });
  const state = makeState();
  const material = stockTreeMaterial();
  for (const id of ids) {
    const geo = modelGeometry(id)!;
    const mesh = new THREE.InstancedMesh(geo, material, 1);
    mesh.name = 'm:' + id;
    const inst = { x: 5, y: 0, z: -7, rotationY: Math.PI / 2, scaleX: 1, scaleY: 1, scaleZ: 1,
      color: [1, 1, 1] as const };
    const group = { geo, mesh, isModel: true, capacity: 1, instances: [inst], boundsStale: false };
    writeInstance(group, 0, inst);
    const original = mesh.instanceMatrix.array.slice();
    const groups = new Map([[mesh.name, group]]);
    const update = (distance: number, remodel = false, trees = true) =>
      layer.update(state, groups, new THREE.Vector3(), distance, { grass: false, wind: true, trees, remodel });
    update(12);
    const canopy = mesh.geometry;
    expect(canopy).not.toBe(geo);
    expect(canopy.getAttribute('aFlex').count).toBe(geo.getAttribute('position').count);
    for (const key of ['position','normal','color','aDepthRank','aObjFade']) {
      const src = geo.getAttribute(key);
      if (src) expect(canopy.getAttribute(key).array).toEqual(src.array);
    }
    expect(canopy.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    const axis = canopy.getAttribute('aCrownAxis'), normal = geo.getAttribute('normal');
    expect(axis.normalized).toBe(true);
    expect(axis.array.some((value,i) => Math.abs(value / 127 - normal.array[i]!) > .05)).toBe(true);
    const light = canopy.getAttribute('aTreeLight');
    expect(light.count).toBe(geo.getAttribute('position').count);
    expect(light.array.every(x => x >= 0 && x <= 1)).toBe(true);
    expect(light.array.some(x => x > .45 && x < .96)).toBe(true);
    if (canopy.index) {
      const indices = canopy.index.array;
      expect(indices.length).toBe(geo.getAttribute('position').count);
      for (const a of Object.values(canopy.attributes)) {
        expect(indices.every((v,i) => {
          for (let k = 0; k < a.itemSize; k++) {
            if (!Object.is(a.array[v*a.itemSize+k], a.array[i*a.itemSize+k])) return false;
          }
          return true;
        })).toBe(true);
      }
    }
    expect(geo.hasAttribute('aFlex')).toBe(false);
    expect(mesh.instanceMatrix.array).toEqual(original);
    update(80);
    expect(mesh.geometry).toBe(canopy);
    update(10, true);
    expect(mesh.geometry).not.toBe(canopy);
    update(10);
    expect(mesh.geometry).toBe(canopy);
    expect(mesh.instanceMatrix.array).toEqual(original);
    update(10, false, false);
    expect(mesh.material).toBe(material);
    expect(mesh.geometry).toBe(geo);
    mesh.dispose();
  }
  layer.dispose();
  material.dispose();
});

it.each(['tree-mango','tree-apple','tree-plum','tree-avocado'])(
  'separates overlapping %s boughs without shading fruit, stems or the exposed cap', async id => {
    await loadModels([id]);
    const source = modelGeometry(id)!;
    const tree = catalogTree(source,id);
    // Compare against the same geometry with the local sky test alone.
    // Use the same warm-bark classification for the two #886039 trunks.
    const baseline = catalogTree(source,id === 'tree-mango' || id === 'tree-avocado' ? 'tree-peach' : 'generic');
    const light = tree.getAttribute('aTreeLight'), local = baseline.getAttribute('aTreeLight');
    const motion = tree.getAttribute('aLeafPaint'), prior = baseline.getAttribute('aLeafPaint');
    const p = tree.getAttribute('position'), color = tree.getAttribute('color');
    const { min, max } = tree.boundingBox!;
    let covered = 0, exposed = 0, changedMasks = 0, changedOutsideLeaves = 0;
    for (let i = 0; i < p.count; i++) {
      // Motion and the shadow pass use the same leaf and wood masks.
      if (motion.getZ(i) !== prior.getZ(i) || light.getZ(i) !== local.getZ(i)) changedMasks++;
      const green = color.getY(i) >= color.getX(i);
      const cap = p.getY(i) >= max.y - .1 * (max.y - min.y);
      if (!green || cap) {
        if (light.getX(i) !== local.getX(i)) changedOutsideLeaves++;
        if (green && cap) exposed++;
      } else if (light.getX(i) < .8 * local.getX(i)) covered++;
    }
    expect(covered).toBeGreaterThan(0);
    expect(exposed).toBeGreaterThan(0);
    expect(changedOutsideLeaves).toBe(0);
    expect(changedMasks).toBe(0);
    expect(tree.getAttribute('aFlex').array).toEqual(baseline.getAttribute('aFlex').array);
    expect(tree.index?.array).toEqual(baseline.index?.array);
    tree.dispose();
    baseline.dispose();
  },
);

it.each(['tree-ginkgo','tree-apple','tree-mango','tree-plum'])(
  'splits the light across %s tiers while retaining positive gain at full flutter', async id => {
    await loadModels([id]);
    const tree = catalogTree(modelGeometry(id)!,id);
    const paint = tree.getAttribute('aLeafPaint'), flex = tree.getAttribute('aFlex');
    const color = tree.getAttribute('color');
    let lo = 0, hi = 0;
    for (let i = 0; i < paint.count; i++) {
      if (paint.getY(i) >= -.5 || paint.getZ(i) <= 0) continue;
      if (paint.getY(i) < -1.5 && color.getY(i) < color.getX(i)) continue;
      // opening.y in [-.5,.5] swaps the sunlit and sheltered tiers.
      const gain = (11*flex.getX(i)-.54)*.5*paint.getZ(i);
      lo = Math.min(lo,gain);
      hi = Math.max(hi,gain);
    }
    expect(lo).toBeLessThan(0);
    expect(hi).toBeGreaterThan(0);
    // Include the simultaneous worst-case variant, gap and leaf motion.
    expect(1-.45*.5-.64*.5-.104-Math.max(-lo,hi)).toBeGreaterThan(.08);
    tree.dispose();
  },
);

it.each(['tree-ginkgo','tree-apple','tree-mango','tree-plum'])(
  'keeps %s canopy openings bounded and separates overlapping boughs in still air', async id => {
    await loadModels([id]);
    const tree = catalogTree(modelGeometry(id)!,id);
    const p = tree.getAttribute('position'), n = tree.getAttribute('aCrownAxis');
    const paint = tree.getAttribute('aLeafPaint'), flex = tree.getAttribute('aFlex');
    const color = tree.getAttribute('color');
    let darkest = 0, clearest = 1, changed = 0, count = 0;
    for (let i = 0; i < p.count; i++) {
      if (paint.getZ(i) <= 0 || (paint.getY(i) < -1.5 && color.getY(i) < color.getX(i))) continue;
      const x = p.getX(i)-.26*n.getX(i), z = p.getZ(i)-.26*n.getZ(i);
      const tier = THREE.MathUtils.smoothstep(flex.getX(i),.022,.082);
      const cover = (u: number,v: number,seed: number) => {
        const slot = x*(.55+.78*u)+z*(-.46+.78*v)+.37*x*z+.47*tier+seed;
        const gap = THREE.MathUtils.smoothstep(Math.abs(slot-Math.floor(slot)-.5),.06,.42);
        return paint.getZ(i)*(1-(.60+.40*tier)*gap);
      };
      const a = cover(-.37,.17,.16), b = cover(.25,-.21,.78);
      if (Math.abs(a-b) > .25) changed++;
      darkest = Math.max(darkest,a,b);
      clearest = Math.min(clearest,a,b);
      count++;
    }
    expect(darkest).toBeLessThanOrEqual(1);
    expect(darkest).toBeGreaterThan(.9);
    expect(clearest).toBeGreaterThanOrEqual(0);
    expect(clearest).toBeLessThan(.15);
    expect(changed).toBeGreaterThan(count*.25);
    tree.dispose();
  },
);

it('shades the shelf beneath a fan without dimming its tip or open side', () => {
  const shade = (flex: number, side: number, shelter: number) =>
    (1-THREE.MathUtils.smoothstep(flex,.033,.067))*(.5-side)*(1-.70*shelter);
  for (const flex of [.022,.05,.067,.092]) {
    const closed = shade(flex,-.5,0);
    expect(closed).toBeLessThanOrEqual(1);
    expect(closed).toBeGreaterThanOrEqual(0);
    expect(shade(flex,.5,0)).toBe(0);
    if (flex >= .067) expect(closed).toBe(0);
  }
  expect(shade(.033,-.5,0)).toBeGreaterThan(shade(.033,-.5,1));
});

it('opens the unoccluded sky above each leaf lobe even at maximum cover', () => {
  const shelter = (rise: number) => 1-THREE.MathUtils.smoothstep(rise,-.42,.68);
  expect(shelter(-1)).toBe(1);
  expect(shelter(.68)).toBe(0);
  expect(shelter(1)).toBe(0);
  expect(shelter(0)).toBeGreaterThan(shelter(.3));
  for (let y = -1; y <= 1; y += .01) {
    const amount = shelter(y);
    expect(amount).toBeGreaterThanOrEqual(0);
    expect(amount).toBeLessThanOrEqual(1);
    expect(amount).toBeGreaterThanOrEqual(shelter(y+.01));
  }
});

it('shades the lower ginkgo fans without changing the crown top, wood, motion or indexing', async () => {
  await loadModels(['tree-ginkgo']);
  const source = modelGeometry('tree-ginkgo')!;
  const tree = catalogTree(source,'tree-ginkgo');
  const generic = catalogTree(source,'generic');
  const sky = tree.getAttribute('aTreeLight'), before = generic.getAttribute('aTreeLight');
  const p = source.getAttribute('position'), n = tree.getAttribute('aCrownAxis');
  const {min,max} = tree.boundingBox!;
  let shaded = 0, clear = 0;
  for (let i = 0; i < sky.count; i++) {
    const t = (p.getY(i)-min.y)/(max.y-min.y);
    if (t >= .76 || sky.getZ(i) === 1 || n.getY(i) <= .08) {
      if (sky.getX(i) === before.getX(i)) clear++;
      else throw new Error('exposure changed outside the ginkgo shelves');
    }
    if (sky.getX(i) < .6*before.getX(i)) shaded++;
  }
  expect(shaded).toBeGreaterThan(0);
  expect(clear).toBeGreaterThan(0);
  expect(tree.getAttribute('aFlex').array).toEqual(generic.getAttribute('aFlex').array);
  expect(tree.index?.array).toEqual(generic.index?.array);
  tree.dispose();
  generic.dispose();
});

it.each(['full','lite'] as const)('separates %s leaf projections without pulling fruit or wood into a tilted triangle', async quality => {
  const ids = ['tree-ginkgo','tree-apple','tree-mango','tree-plum'];
  await loadModels(ids);
  for (const id of ids) {
    const tree = catalogTree(modelGeometry(id,quality)!,id);
    const paint = tree.getAttribute('aLeafPaint'), color = tree.getAttribute('color');
    const light = tree.getAttribute('aTreeLight'), axis = tree.getAttribute('aCrownAxis');
    const flex = tree.getAttribute('aFlex');
    const pigments = new Set<number>(), pigment = new THREE.Color();
    const families = new Set<number>();
    let improved = 0, mixed = 0, lower = 0, upper = 0, minWeight = Infinity;
    for (let i = 0; i < paint.count; i++) {
      families.add(paint.getY(i));
      // A mixed triangle could interpolate a fruit or trunk UV into
      // the daylight tilt even if the vertex selector excluded it.
      const leaf = paint.getZ(i) > 0 && light.getY(i) === 0 &&
        (paint.getY(i) > -1.5 || color.getY(i) >= color.getX(i));
      if (!leaf) continue;
      pigments.add(pigment.setRGB(color.getX(i),color.getY(i),color.getZ(i)).getHex());
      const start = i - i%3;
      for (let k = start; k < start+3; k++) {
        if (light.getZ(k) || !paint.getZ(k) || light.getY(k) ||
          (id !== 'tree-ginkgo' && color.getY(k) < color.getX(k))) mixed++;
      }
      const x = axis.getX(i)**4, y = axis.getY(i)**4, z = axis.getZ(i)**4;
      const main = Math.max(x,y,z), sum = x*x+y*y+z*z;
      minWeight = Math.min(minWeight,sum);
      if (main*main/sum > main/(x+y+z)+.08) improved++;
      const offset = .24*.5*(10*flex.getX(i)-.49);
      lower = Math.min(lower,offset);
      upper = Math.max(upper,offset);
    }
    // All corners select the same sign for the interpolated weight.
    expect(families).toEqual(new Set([id === 'tree-ginkgo' ? -1 : -2]));
    // Only the three authored greens (or the three ginkgo golds).
    // No #e3af42 mango skin even though it matches the warm leaf test.
    expect(pigments).toEqual(new Set(id === 'tree-ginkgo'
      ? [0xd6a647,0xedc45e,0xb58b39] : [0x467741,0x679448,0x2d5937]));
    expect(mixed).toBe(0);
    expect(improved).toBeGreaterThan(0);
    // Even after byte quantization, every barycentric combination
    // stays far above the fragment shader's .0001 denominator floor.
    expect(minWeight).toBeGreaterThan(.03);
    expect(lower).toBeLessThan(0);
    expect(upper).toBeGreaterThan(0);
    tree.dispose();
  }
});

it.each(['tree-peach', 'tree-mango', 'tree-flame', 'tree-avocado'])(
  'keeps the actual %s trunk and upper branches opaque while the crown filters light', async id => {
    await loadModels([id]);
    const source = modelGeometry(id)!;
    const tree = catalogTree(source, id);
    const paint = tree.getAttribute('aLeafPaint'), wood = tree.getAttribute('aTreeLight');
    const colors = source.getAttribute('color'), pos = source.getAttribute('position');
    const swatch = new THREE.Color();
    let upperWood = 0, eligible = 0, misclassified = 0;
    for (let i = 0; i < colors.count; i++) {
      const rgb = swatch.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i)).getHex();
      if (rgb === 0x886039) {
        if (pos.getY(i) > 1) upperWood++;
        if (paint.getZ(i) !== 0 || wood.getZ(i) !== 1) misclassified++;
      } else if (paint.getZ(i) * (1 - wood.getZ(i)) > .75) eligible++;
    }
    expect(upperWood).toBeGreaterThan(0);
    expect(misclassified).toBe(0);
    expect(eligible).toBeGreaterThan(0);
    tree.dispose();
  },
);

it.each(['full','lite'] as const)('applies the %s shadow mask only where the actual stems stay opaque', async quality => {
  const filtered = ['fir','ginkgo','mango','apple','plum','peach','flame','avocado'];
  const species = [...filtered,'welcoming-pine','bamboo','cactus','baobab','dragonblood'];
  const ids = species.flatMap(name => ['tree-'+name,'tree-'+name+'-sapling']);
  await loadModels(ids);
  const layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const stock = stockTreeMaterial();
  const state = makeState();
  const groups = new Map(ids.map(id => {
    const geo = modelGeometry(id,quality)!;
    const mesh = new THREE.InstancedMesh(geo,stock,1);
    mesh.setMatrixAt(0,new THREE.Matrix4());
    mesh.name = 'm:'+id;
    const group = { geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false };
    return [mesh.name,group] as const;
  }));
  const update = (trees: boolean) => layer.update(state,groups,new THREE.Vector3(),12,
    { trees,wind:true,grass:false });
  update(true);
  const swatch = new THREE.Color();
  for (const {mesh,geo} of groups.values()) {
    const id = mesh.name.slice(2);
    const enabled = filtered.includes(id.slice('tree-'.length));
    expect(mesh.customDepthMaterial !== undefined,id).toBe(enabled);
    if (!enabled) continue;
    const stems = new Set(getSpec(id)!.parts.filter(p=>p.shape === 'cylinder').map(p=>new THREE.Color(p.color).getHex()));
    const color = geo.getAttribute('color');
    const paint = mesh.geometry.getAttribute('aLeafPaint'), light = mesh.geometry.getAttribute('aTreeLight');
    let holes = 0, openings = 0;
    for (let i=0; i<color.count; i++) {
      if (paint.getZ(i)*(1-light.getZ(i)) <= .75) continue;
      const rgb = swatch.setRGB(color.getX(i),color.getY(i),color.getZ(i)).getHex();
      if (stems.has(rgb)) holes++;
      else openings++;
    }
    expect(holes,id).toBe(0);
    expect(openings,id).toBeGreaterThan(0);
  }
  update(false);
  for (const {mesh,geo} of groups.values()) {
    expect(mesh.customDepthMaterial).toBeUndefined();
    expect(mesh.geometry).toBe(geo);
    mesh.dispose();
  }
  layer.dispose();
  stock.dispose();
});

it('returns indirect light only to shaded lower fir sprays using their filtered needle tips', async () => {
  const ids = ['tree-fir','tree-welcoming-pine','tree-fir-sapling','tree-peach'];
  await loadModels(ids);
  const { smoothstep, clamp } = THREE.MathUtils;
  const swatch = new THREE.Color();
  let eligible = 0, outside = 0;
  for (const id of ids) {
    const source = modelGeometry(id)!;
    const tree = catalogTree(source,id);
    const color = tree.getAttribute('color'), paint = tree.getAttribute('aLeafPaint'), light = tree.getAttribute('aTreeLight');
    expect(color.array).toEqual(source.getAttribute('color').array);
    for (let i = 0; i < paint.count; i++) {
      const {r,g,b} = swatch.setRGB(color.getX(i),color.getY(i),color.getZ(i));
      const cool = clamp(100*Math.min(g-r,b-.35*g),0,1);
      const spray = Math.max(0,paint.getY(i))*(1-smoothstep(light.getX(i),.64,.98));
      const tip = (alpha: number) => spray*paint.getZ(i)*cool*.40*smoothstep(alpha,.484,.57);
      if (tip(.6) === 0) continue;
      if (id !== 'tree-fir' || ![0x305c43,0x386743,0x3e6d48].includes(swatch.getHex()) ||
          light.getZ(i) !== 0 || light.getX(i) >= .98 || tip(.48) !== 0 ||
          tip(.52) >= tip(.56) || tip(.6) > .40) outside++;
      else eligible++;
    }
    tree.dispose();
  }
  expect(eligible).toBeGreaterThan(0);
  expect(outside).toBe(0);
});

it('deepens the original broadleaf creases while keeping the average mip response neutral', () => {
  const paint = leafPaint(), tile = crownLight(paint);
  const data = tile.image.data as Uint8Array;
  let sum = 0, lit = 0, low = 1, high = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]! / 255;
    const gain = THREE.MathUtils.clamp(1.35*(r-.535),-.23,.085);
    sum += r;
    lit += r*(1+gain);
    low = Math.min(low,1+gain);
    high = Math.max(high,1+gain);
  }
  expect(low).toBeCloseTo(.77);
  expect(high).toBeCloseTo(1.085);
  expect(4*sum/data.length).toBeCloseTo(.535,2);
  expect(Math.abs(lit/sum-1)).toBeLessThan(.001);
  tile.dispose();
  paint.dispose();
});

it('specialises only zero flower and needle masks in both solid and fading catalogue passes', async () => {
  const ids = ['tree-ginkgo','tree-apple','tree-fir','tree-peach','tree-plum'];
  await loadModels(ids);
  const stock = stockTreeMaterial(), fade = createProximityFade();
  const layer = new VegetationLayer(new THREE.Scene(),fade,{value:0});
  const camera = new THREE.PerspectiveCamera();
  camera.position.z = 60;
  const groups = new Map(ids.map(id => {
    const geo = modelGeometry(id)!.clone();
    ensureFadeRadius(geo);
    // A single blossom at the end of an otherwise eligible model must
    // retain the full path, independent of its name or the current view.
    const color = geo.getAttribute('color');
    if (id === 'tree-plum') color.setXYZ(color.count-1,.84,.12,.53);
    const mesh = new THREE.InstancedMesh(geo,stock,1);
    mesh.name = 'm:'+id;
    mesh.setMatrixAt(0,new THREE.Matrix4());
    const group = {geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false};
    return [mesh.name,group] as const;
  }));
  const keys = new Set<string>();
  const update = (atLens: boolean) => {
    if (atLens) fade.atLens(.95,3);
    else fade.byObject();
    layer.update(makeState(),groups,new THREE.Vector3(),12,{camera,trees:true,wind:true,grass:false,snow:atLens});
    for (const {mesh} of groups.values()) {
      const compact = mesh.name === 'm:tree-ginkgo' || mesh.name === 'm:tree-apple';
      const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      mesh.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
      keys.add(mesh.material.customProgramCacheKey());
      expect(mesh.material.side).toBe(stock.side);
      expect(mesh.material.flatShading).toBe(stock.flatShading);
      expect(shader.uniforms.uSnowDust!.value).toBe(Number(atLens));
      const spray = mesh.name === 'm:tree-fir' || mesh.name === 'm:tree-peach';
      const vertex = shader.vertexShader;
      expect(vertex.includes('#define PETIT_NO_FANS')).toBe(spray);
      expect(shader.fragmentShader.includes('transmitted *= 1.-.74*bloom;')).toBe(!compact);
      expect(vertex.includes('vTreeLight.y = 0.;')).toBe(compact);
      const active = spray ? vertex.replace(/#ifndef PETIT_NO_FANS[^#]*#endif/g,'') : vertex;
      expect(active.includes('vec2 heart = position.xz')).toBe(!spray);
      expect(active.includes('float aperture = mix(')).toBe(!spray);
      expect(active).toContain('vPlanes *= vPlanes;');
      expect(active).toContain('texelFetch(uGrove,');
      expect(active).toContain('bool petals =');
      if (spray) expect(active).not.toMatch(/cleft|overhang|capLight|boughCover/);
      expect(shader.fragmentShader.includes('fadeDither')).toBe(atLens);
      expect(shader.fragmentShader.match(/texture2D\(uLeafPaint,/g)).toHaveLength(3);
      for (const stage of [shader.vertexShader,shader.fragmentShader]) {
        expect(stage).not.toContain('vSolarHeight');
        const channels = stage.match(/centroid varying (?:float|vec[234]) v(?:Branch|Planes|TreeLight|Relief|Crown|LeafPaint|Foliage);/g)!;
        expect(channels.reduce((count,line) => count+Number(/vec([234])/.exec(line)?.[1] ?? 1),0)).toBe(compact ? 12 : 14);
      }
      // Each face lies wholly on one side of the wood threshold. Use
      // the same packing through the fade and on the compact path.
      expect(shader.vertexShader).toContain('vTreeLight.z = 1.+clamp(height,0.,1.);');
      expect(shader.vertexShader).toContain('vTreeLight.z = -mix(smoothstep(.19,.92,height),1.,gold);');
      expect(shader.fragmentShader).toContain('float wood = step(.5,vTreeLight.z);');
      expect(shader.fragmentShader).toContain('float opening = abs(vTreeLight.z-wood);');
      expect(shader.fragmentShader).toContain('outgoingLight += returnWeight * diffuseColor.rgb');
      expect(shader.fragmentShader.includes('float spray')).toBe(!compact);
      expect(shader.fragmentShader.includes('float coolNeedles')).toBe(!compact);
      expect(shader.fragmentShader.includes('bloom * transmitted')).toBe(!compact);
      expect(shader.fragmentShader.includes('float foldGain')).toBe(compact);
      expect(shader.vertexShader.includes('if (aLeafPaint.y < -1.5) vCrown.z = -vCrown.z;')).toBe(compact);
      expect(shader.fragmentShader.includes('if (vCrown.z < 0.) {')).toBe(compact);
      expect(shader.fragmentShader.includes('vec3 vTreeLight = vec3(abs(vCrown.z),0.,vCrown.w);')).toBe(compact);
      if (!compact) continue;
      expect(shader.vertexShader).toContain(
        'if (aLeafPaint.y < -.5 && uCrownSun.y > 0. && uSnowDust == 0.) vCrown.y = -vCrown.y;');
      expect(shader.fragmentShader).toContain('vec3 vLeafPaint = vec3(vCrown.x,0.,abs(vCrown.y));');
      expect(shader.fragmentShader).toContain('max(0.,-vCrown.y) * clamp(1.35*(shade.r-.535),-.23,.085)');
      expect(shader.fragmentShader).toContain('paintLight *= 1.+foldGain;');
      expect(shader.fragmentShader).toContain('transmission *= 1.+min(0.,foldGain);');
      expect(shader.vertexShader).toContain('vRelief = vec4(vPlanes,vFoliage)');
      expect(shader.vertexShader).toContain('vCrown = vec4(vLeafPaint.xz,vTreeLight.xz)');
      expect(shader.fragmentShader).toContain('float paintLight = shade.r * 1.91');
      expect(shader.fragmentShader).toContain('float grainLight = shade.b');
      expect(shader.fragmentShader).not.toMatch(/shade\.[ag]|centroid varying vec3 vLeafPaint/);
    }
  };
  update(false);
  update(true);
  update(false);
  expect(keys.size).toBe(6);
  layer.dispose();
  for (const {geo,mesh} of groups.values()) {
    expect(mesh.material).toBe(stock);
    expect(mesh.geometry).toBe(geo);
    mesh.dispose();
    geo.dispose();
  }
  stock.dispose();
});

it('steers catalogue scattering with the daytime sun and clears the same uniform when weather changes', async () => {
  await loadModels(['tree-mango','tree-peach']);
  const stock = stockTreeMaterial(), layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const groups = new Map(['tree-mango','tree-peach'].map(id => {
    const geo = modelGeometry(id)!;
    const mesh = new THREE.InstancedMesh(geo,stock,1);
    mesh.name = 'm:'+id;
    const group = {geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false};
    return [mesh.name,group] as const;
  }));
  const sun = new THREE.DirectionalLight();
  sun.target.position.set(7,2,10);
  sun.position.set(4,6,10);
  const update = (daySun?: THREE.DirectionalLight) => layer.update(makeState(),groups,new THREE.Vector3(),12,
    {trees:true,grass:false,wind:false,daySun});
  update(sun);
  const uniforms = Array.from(groups.values(), ({mesh}) => {
    const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mesh.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    const vertex = shader.vertexShader;
    const projection = vertex.slice(vertex.indexOf('if (aLeafPaint.y < -.5 && aLeafPaint.z > 0.)'),
      vertex.indexOf('vBranch.xyz = site'));
    expect(projection).toContain('uCrownSun.y > 0. && uSnowDust == 0. && vLeafPaint.z > 0. && vTreeLight.y == 0.');
    expect(projection.indexOf('vec2 tilt = .24*opening')).toBeGreaterThan(projection.indexOf('vLeafPaint.z = 0.;'));
    expect(projection).toContain('site.y = -(site.y + dot(position.xz,tilt));');
    expect(projection).toContain('site.xz -= tilt*(10.*aFlex-.49)');
    expect(projection.match(/vPlanes \*= vPlanes;/g)).toHaveLength(2);
    expect(projection).not.toMatch(/transformed|uPlantTime|viewMatrix|objectNormal/);
    const dry = projection.indexOf('if (uCrownSun.y > 0. && uSnowDust == 0.');
    expect(projection.indexOf('vec2 heart = position.xz - .26*aCrownAxis.xz')).toBeGreaterThan(dry);
    expect(projection).toContain('float shelter = 1.-smoothstep(-.42,.68,aCrownAxis.y);');
    expect(projection).toContain('boughCover = vLeafPaint.z*(1.-(.60+.40*tier)*gap)*shelter;');
    expect(projection).toContain('vTreeLight.x *= 1.-.53*boughCover;');
    expect(vertex.indexOf('vLeafPaint.x -= .31*boughCover*(1.+vLeafPaint.x)'))
      .toBeGreaterThan(vertex.indexOf('vLeafPaint.x += (11.*aFlex-.54)'));
    expect(shader.fragmentShader).not.toContain('boughCover');
    const overlap = projection.indexOf('if (aLeafPaint.y < -1.5)');
    expect(overlap).toBeGreaterThan(projection.indexOf('float gap ='));
    expect(vertex).toContain('float gapLight = smoothstep(-.37,.37,flank)-.5;');
    expect(projection.slice(dry,overlap)).toContain(
      'float lowLeaf = vLeafPaint.z*(1.-smoothstep(.033,.067,aFlex));');
    expect(projection.slice(overlap)).toMatch(
      /overhang = lowLeaf\*\(1\.-\.28\*gap\)\*\(1\.\+\.20\*\(1\.-tier\)\);\s*} else {/);
    expect(projection.slice(overlap)).toMatch(
      /overhang = lowLeaf\*\(\.5-gapLight\)\*\(1\.-\.70\*shelter\);\s*}\s*capLight = max\(0\.,aCrownAxis\.y\)\*cap;\s*vTreeLight\.x \*= 1\.-\.45\*overhang;/);
    expect(vertex).toContain('vBranch.w *= 1.-.44*overhang;');
    expect(vertex.indexOf('vLeafPaint.x -= .38*overhang*(1.+vLeafPaint.x)'))
      .toBeGreaterThan(vertex.indexOf('vLeafPaint.x -= .31*boughCover'));
    expect(shader.fragmentShader).not.toContain('overhang');
    const opening = vertex.slice(vertex.indexOf('if (uCrownSun.y > 0.)'),vertex.indexOf('#include <morphtarget_vertex>'));
    expect(opening).toContain('position.xz + .56*aCrownAxis.xz');
    expect(opening).toContain('instanceMatrix[0].xz*reach.x + instanceMatrix[2].xz*reach.y');
    expect(opening).toContain('sideLight -= vTreeLight.y * max(0.,sideLight);');
    expect(opening).toContain('vLeafPaint.z * (1.-.5*vTreeLight.y)');
    expect(opening).toContain('min(1.,vBranch.w*(1.+response*sideLight))');
    expect(opening).not.toMatch(/uPlantTime|viewMatrix|vColor|transformed/);
    expect(shader.fragmentShader).not.toContain('uCrownSun');
    const lateral = opening.slice(opening.indexOf('if (aLeafPaint.y < -.5 && uSnowDust')).split('}')[0];
    expect(lateral).toContain('vTreeLight.y == 0. && vTreeLight.z == 0.');
    expect(lateral).toContain('vec2(uCrownSun.z,-uCrownSun.x)');
    expect(lateral).toContain('bend*vBranch.w*(1.-vBranch.w)');
    expect(lateral).not.toMatch(/texture|gl_Position|vPlanes|vBranch\.xyz|vLeafPaint\.z\s*=/);
    expect(shader.fragmentShader).not.toContain('float bend = vLeafPaint.z * aperture');

    return shader.uniforms.uCrownSun!;
  });
  for (const uniform of uniforms) expect(uniform.value).toEqual(new THREE.Vector3(-3,4,0).normalize());
  update();
  for (const uniform of uniforms) expect(uniform.value).toEqual(new THREE.Vector3());
  sun.position.set(7,8,18);
  update(sun);
  for (const uniform of uniforms) expect(uniform.value).toEqual(new THREE.Vector3(0,6,8).normalize());
  layer.dispose();
  for (const {mesh} of groups.values()) mesh.dispose();
  stock.dispose();
});

it('casts stable crown gaps only in the shadow pass and restores existing depth hooks', async () => {
  await loadModels(['tree-fir']);
  const geo = modelGeometry('tree-fir')!;
  const stock = stockTreeMaterial();
  const mesh = new THREE.InstancedMesh(geo,stock,1);
  mesh.name = 'm:tree-fir';
  mesh.setMatrixAt(0,new THREE.Matrix4());
  const group = { geo, mesh, isModel: true, capacity: 1, instances: [], boundsStale: false };
  const groups = new Map([[mesh.name,group]]);
  const layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const state = makeState();
  const update = (trees: boolean, remodel = false, snow = false) => layer.update(state,groups,new THREE.Vector3(),12,
    { trees, remodel, snow, wind:true, grass:false });
  update(true);
  const lit = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  mesh.material.onBeforeCompile(lit,{} as THREE.WebGLRenderer);
  expect(lit.vertexShader).toContain('vec2 plant = instanceMatrix[3].xz');
  expect(lit.vertexShader).toContain('dot(position.xz,opening)');
  expect(lit.vertexShader).toContain('dot(aCrownAxis.xz,opening)');
  expect(lit.vertexShader).toContain('vPlanes = aCrownAxis*aCrownAxis');
  expect(lit.vertexShader).not.toContain('objectNormal');
  expect(lit.fragmentShader).toContain('#include <normal_fragment_begin>');
  expect(lit.fragmentShader).not.toMatch(/#undef FLAT_SHADED|\bnormal\s*[-+*/]?=/);
  expect(lit.vertexShader).toMatch(/float flutter = sin\(phase \* \([^)]*variant/);
  // The warm-fruit correction is downstream of wind, never an edit
  // to the authored colour or to the depth shader's motion mask.
  expect(lit.vertexShader.indexOf('vLeafPaint.z = 0.;')).toBeGreaterThan(lit.vertexShader.indexOf('transformed.xz += drift'));
  expect(lit.vertexShader).not.toContain('vColor.rgb *=');
  expect(lit.fragmentShader.match(/texture2D\(uLeafPaint,/g)).toHaveLength(3);
  // Soft return operates after normal Lambert shading, only on
  // non-wood tissue. It cannot brighten a completely occluded sun.
  expect(lit.vertexShader).toContain('vBranch.w = .5+.5*aCrownAxis.y');
  const tier = lit.vertexShader.slice(lit.vertexShader.indexOf('vBranch.w = .5+.5*aCrownAxis.y'));
  expect(tier).toContain('if (aLeafPaint.y < -.5)');
  expect(tier).toContain('clamp(vBranch.w + .29*shoulder,0.,1.)');
  expect(tier).toContain('vLeafPaint.x += (11.*aFlex-.54)*opening.y*vLeafPaint.z');
  expect(tier.indexOf('vLeafPaint.x +=')).toBeGreaterThan(tier.indexOf('if (aLeafPaint.y < -.5)'));
  const height = tier.slice(tier.indexOf('#if NUM_DIR_LIGHTS == 1'),tier.indexOf('#endif',tier.indexOf('#if NUM_DIR_LIGHTS == 1')));
  expect(tier.indexOf('vec2 radial =')).toBeGreaterThan(tier.indexOf('if (uCrownSun.y > 0.)'));
  expect(height).toContain('if (uSnowDust == 0.)');
  expect(height).toContain('vLeafPaint.z*(1.-vTreeLight.y)*smoothstep(0.,.28*max(.001,color.r),color.r-color.g)');
  expect(height).toContain('vTreeLight.z = -mix(smoothstep(.19,.92,height),1.,gold);');
  expect(height).toContain('instanceMatrix[0].xz*position.x + instanceMatrix[2].xz*position.z');
  expect(height).toContain('smoothstep(.0,.38,stem)*dot(radial,uCrownSun.xz)');
  expect(height).not.toMatch(/transformed|drift|uPlantTime|viewMatrix|aCrownAxis/);
  // Recover the authored rest height even on the long trunk triangles.
  const scale = Number(/sqrt\(max\(0\.,aFlex\/([.\d]+)\)\)/.exec(height)![1]);
  const flex = mesh.geometry.getAttribute('aFlex'), positions = mesh.geometry.getAttribute('position');
  const bounds = new THREE.Box3().setFromBufferAttribute(positions as THREE.BufferAttribute);
  let error = 0;
  for (let i=0;i<flex.count;i++) {
    const actual = Math.sqrt(Math.max(0,flex.getX(i)/scale));
    const expected = (positions.getY(i)-bounds.min.y)/(bounds.max.y-bounds.min.y);
    error = Math.max(error,Math.abs(actual-expected));
  }
  expect(error).toBeLessThan(1e-6);
  const light = lit.fragmentShader.split('#include <lights_fragment_end>')[1]!;
  const solar = light.slice(light.indexOf('float returnWeight'),light.indexOf('rim * rim * transmission'));
  expect(solar).toMatch(/float returnWeight = vFoliage;\s*#if NUM_DIR_LIGHTS == 1 && NUM_POINT_LIGHTS == 0 && NUM_SPOT_LIGHTS == 0/);
  const threshold = Number(/if \(directionalLights\[0\].color.g > ([.\d]+) && uSnowDust == 0\.\)/.exec(solar)![1]);
  for (const [environment,palette] of Object.entries(weather)) {
    const green = new THREE.Color(palette.sun).g * palette.energy;
    expect(green > threshold).toBe(environment === 'day');
  }
  expect(solar).toContain('float exposed = opening*beam;');
  expect(solar).toContain('float sheen = exposed*tissue*');
  expect(solar).toMatch(/}\s*#endif\s*outgoingLight \+= returnWeight/);
  expect(solar).toContain('float root = max(0.,wood-5.88*opening);');
  expect(solar).not.toMatch(/texture|discard|gl_FragDepth|smoothstep\(|indirectDiffuse/);
  // A fully screened, vertical face still gets the maximum green bounce
  // from the Lambert chunk. It must stay below the sheen threshold.
  const beam = /beam = clamp\(([.\d]+)\*\(directLight.color.g\/directionalLights\[0\].color.g-([.\d]+)\),0\.,1\.\)/.exec(solar)!;
  const response = (g: number) => THREE.MathUtils.clamp(Number(beam[1])*(g-Number(beam[2])),0,1);
  expect(response(1.084*(.058+.077))).toBe(0);
  expect(response(1.084-.458)).toBeGreaterThan(0);
  expect(response(1.084-.458)).toBeLessThan(1);
  expect(response(1.084)).toBe(1);
  const tips = light.slice(light.indexOf('float coolNeedles'),light.indexOf('outgoingLight = max'));
  expect(tips).toContain('.40*smoothstep(.484,.57,shade.a)');
  expect(tips).toContain('skyReturn += spray*vLeafPaint.z*coolNeedles*tipLight');
  expect(tips).toContain('outgoingLight += reflectedLight.indirectDiffuse * skyReturn');
  expect(tips).not.toMatch(/texture|directLight\.|diffuseColor(?:\.\w+)?\s*[*+\-/]?=/);
  const scatter = light.slice(light.indexOf('float tissue'),light.indexOf('float grainLight'));
  expect(scatter).toContain('vFoliage * (1.-wood)');
  expect(scatter).toContain('NUM_DIR_LIGHTS == 1 && NUM_POINT_LIGHTS == 0 && NUM_SPOT_LIGHTS == 0');
  expect(scatter).toContain('diffuseColor.rgb * directLight.color');
  expect(scatter).toContain('scattered - reflectedLight.directDiffuse');
  expect(scatter).not.toMatch(/directionalLights\[|texture2D|\bnormal\b/);
  const snow = lit.fragmentShader.match(/if \(uSnowDust > 0\.\) \{([^}]*)\}/);
  expect(snow?.[1]).toContain('float deposit');
  expect(snow?.[1]).toContain('float powdered');
  expect(snow?.[1]).toContain('leaf *=');
  const shared = lit.fragmentShader.slice((snow?.index ?? 0) + (snow?.[0].length ?? 0));
  expect(shared).toContain('mix(1.0, paintLight, reliefWeight)');
  expect(shared).toContain('vec3 transmitted');
  expect(shared).toContain('rim * rim * transmission');
  expect(lit.uniforms.uSnowDust!.value).toBe(0);
  update(true,false,true);
  expect(lit.uniforms.uSnowDust!.value).toBe(1);
  update(true);
  expect(lit.uniforms.uSnowDust!.value).toBe(0);
  const depth = mesh.customDepthMaterial!;
  expect(depth).toBeInstanceOf(THREE.MeshDepthMaterial);
  const shader = { ...THREE.ShaderLib.depth, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  depth.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  expect(shader.vertexShader).toContain('mvPosition.xy * vec2(.16184,.20196)+offset');
  expect(shader.vertexShader).toContain('aLeafPaint.z*(1.-aTreeLight.z)');
  expect(shader.fragmentShader.match(/texture2D\(uCanopy/g)).toHaveLength(2);
  expect(shader.vertexShader).toContain('float opening = aLeafPaint.y > .5 ? .014 + .030*offset.y : .018 + .040*offset.x;');
  expect(shader.vertexShader).toContain('aLeafPaint.z*(1.-aTreeLight.z), .66-opening');
  expect(depth.customProgramCacheKey()).toBe('catalog-crown-depth-v4');
  // Each offset is fract(anchor). Every depth layer of a tree sees
  // the same threshold even if that vertex bends with the breeze.
  const cutoff = shader.vertexShader.split('float opening = ')[1]!.split(';')[0]!;
  expect(cutoff).not.toMatch(/aFlex|position|Camera|[Tt]ime/);
  expect(shader.fragmentShader).toContain('if (light > vSunPatch.w) discard;');
  expect(shader.fragmentShader).toContain('if (vSunPatch.z > .75)');
  expect(shader.fragmentShader).not.toContain('uPlantTime');
  expect(shader.vertexShader).not.toContain('uCrownSun');
  expect(shader.vertexShader + shader.fragmentShader).not.toMatch(/vSolarHeight|returnWeight|float gold/);
  const wood = mesh.geometry.getAttribute('aTreeLight'), paint = mesh.geometry.getAttribute('aLeafPaint');
  const pos = mesh.geometry.getAttribute('position'), bend = mesh.geometry.getAttribute('aFlex');
  let roots = 0, trunk = 0;
  for (let i = 0; i < pos.count; i++) {
    if (wood.getZ(i) === 1) { trunk++; expect(paint.getZ(i)).toBe(0); }
    if (pos.getY(i) === 0) { roots++; expect(bend.getX(i)).toBe(0); }
  }
  expect(roots).toBeGreaterThan(0);
  expect(trunk).toBeGreaterThan(0);
  update(true,true);
  expect(mesh.customDepthMaterial).toBeUndefined();
  update(true);
  expect(mesh.customDepthMaterial).toBe(depth);
  update(false);
  expect(mesh.customDepthMaterial).toBeUndefined();
  const prior = new THREE.MeshDepthMaterial();
  mesh.customDepthMaterial = prior;
  update(true);
  expect(mesh.customDepthMaterial).toBe(prior);
  layer.dispose();
  expect(mesh.customDepthMaterial).toBe(prior);
  expect(mesh.material).toBe(stock);
  prior.dispose();
  stock.dispose();
  mesh.dispose();
});

it('keeps lateral sky exposure monotone and bounded on dry leaves', () => {
  for (const opening of [0,.25,.5,.75,1]) {
    for (const aperture of [0,.17,.34,1]) {
      const bend = aperture * (1.84*opening-.92);
      let previous = -1;
      for (let i = 0; i <= 32; i++) {
        const light = i / 32;
        const result = light + bend*light*(1-light);
        expect(result).toBeGreaterThan(previous);
        expect(result).toBeLessThanOrEqual(1);
        if (i === 0 || i === 32 || aperture === 0) expect(result).toBe(light);
        previous = result;
      }
    }
  }
});
