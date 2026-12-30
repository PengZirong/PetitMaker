import { expect, it } from 'vitest';
import * as THREE from 'three';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { detailedModel, structuralGroup } from '../../../view/map3d/assets/craft';
import { PLANTER, planter } from '../../../view/map3d/assets/sprouting-pot';
import { cabin, cabinGlass, pavilion, PAVILION } from '../../../view/map3d/assets/district';
import { leafShingles } from '../../../view/map3d/assets/district-roofs';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';

const cabins = ['pine','forest','bamboo','peach','sunset','boat','plush','orchard','wave','starbay','fluorite']
  .map(name => 'building-' + name + '-cabin');
const lamp = 'decoration-laneway-streetlamp';

it('retains every cabin contact plane and places low stone landings within each plot', async () => {
  await loadModels(cabins);
  for (const id of cabins) {
    const key = 'm:' + id;
    const snapshot = JSON.stringify(getSpec(id));
    const original = groupModelGeometry(key, 'full')!;
    const detail = detailedModel(key)!;
    detail.computeBoundingBox();
    const bounds = detail.boundingBox!;
    expect(bounds.min.y, id).toBeCloseTo(original.boundingBox!.min.y, 4);
    expect(bounds.max.y, id).toBeCloseTo(original.boundingBox!.max.y, 4);
    const pos = detail.getAttribute('position'), landing = new THREE.Box3();
    for (let i=0; i<pos.count; i++) {
      if (pos.getZ(i)<-1.81 && pos.getY(i)<.1) landing.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos,i));
    }
    expect(landing.min.z,id).toBeLessThan(-2.11);
    expect(landing.min.z,id).toBeGreaterThan(-2.5);
    expect(landing.min.x,id).toBeGreaterThan(-1);
    expect(landing.max.x,id).toBeLessThan(1);
    expect(detail.getAttribute('color').array.every(Number.isFinite)).toBe(true);
    expect(JSON.stringify(getSpec(id))).toBe(snapshot);
    detail.dispose();
  }
});

it('closes the turned edges of the roof leaves and smooths the exposed blade', async () => {
  const id = 'building-peach-cabin';
  await loadModels([id]);
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  leafShingles(parts,4);
  const leaf = parts[parts.length-1]!.mesh!;
  const edges = new Map<string,number>();
  for (const tri of leaf.triangles) {
    for (let i=0; i<3; i++) {
      const a = tri[i]!, b = tri[(i+1)%3]!;
      const k = [Math.min(a,b),Math.max(a,b)].join(',');
      edges.set(k,(edges.get(k)??0)+1);
    }
  }
  expect(new Set(edges.values())).toEqual(new Set([2]));
  expect(leaf.triangles.length).toBeLessThanOrEqual(30);
  const geo = detailedModel('m:'+id)!;
  const n = geo.getAttribute('normal');
  expect(n.count/3).toBeLessThan(5400);
  // The first pair of front faces shares a diagonal. Check both ends
  // after expanding the indexed mesh in the actual calibrated model.
  const start = n.count-3*leaf.triangles.length;
  const vector = (i: number) => new THREE.Vector3().fromBufferAttribute(n,start+i);
  expect(vector(0).length()).toBeCloseTo(1,5);
  expect(vector(0)).toEqual(vector(3));
  expect(vector(2)).toEqual(vector(4));
  expect(vector(0).distanceTo(vector(2))).toBeGreaterThan(.06);
  // Sample both gaps above the fanlight from the terrace side view.
  // A change of lining colour alone cannot make these rays hit a leaf.
  const leaves = parts.filter(p=>p.mesh?.triangles===leaf.triangles);
  const firstLeaf = n.count/3-leaves.length*leaf.triangles.length;
  const mesh = new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const view = new THREE.Vector3(-.39,.41,-.83).normalize();
  function visibleLeaf(x: number, y: number, z: number) {
    const eye = new THREE.Vector3(x,y,z).addScaledVector(view,4);
    const ray = new THREE.Raycaster(eye,view.clone().negate());
    const face = ray.intersectObject(mesh,false)[0]?.faceIndex;
    if (face==null || face<firstLeaf) return undefined;
    return leaves[Math.floor((face-firstLeaf)/leaf.triangles.length)];
  }
  for (const x of [-.32,.42]) expect(visibleLeaf(x,2.97,-1.25)).toBeDefined();
  // Both shoulders must be on the same crown leaf. Intersecting side
  // leaves used to cut rectangular notches out of these two positions.
  const crown = leaves.find(p=>Math.abs(p.pos[0])<.05 && p.pos[2]<-1 && p.pos[1]>3.2);
  expect(crown).toBeDefined();
  for (const x of [-.23,0,.23]) expect(visibleLeaf(x,2.8,-1.52)).toBe(crown);
  mesh.material.dispose();
  geo.dispose();
});

it('seats the gable ridge across the timber and leaves the low door motifs unobstructed', async () => {
  const ids = ['building-boat-cabin','building-sunset-cabin','building-pine-cabin','building-peach-cabin'];
  await loadModels(ids);
  for (const id of ids) {
    const source = getSpec(id)!.parts;
    const parts = source.map(p=>({...p}));
    cabin(parts);
    const trim = parts.slice(source.length);
    const rolled = trim.find(p=>p.color==='#b47643');
    if (id==='building-sunset-cabin' || id==='building-boat-cabin') {
      expect(rolled?.mesh?.triangles).toHaveLength(32);
      expect(rolled!.mesh!.vertices[13]![2]).toBeGreaterThan(.5);
    } else expect(rolled).toBeUndefined();
    const gable = trim.find(p=>p.color==='#dbac68');
    if (id!=='building-peach-cabin') {
      expect(gable?.mesh?.triangles).toHaveLength(32);
      const vertices = gable!.mesh!.vertices;
      for (let i=0; i<vertices.length; i+=3) {
        expect(vertices[i]![2]).toBeLessThan(.5);
        expect(vertices[i+1]![2]).toBeGreaterThan(.5);
        expect(vertices[i+2]![2]).toBeLessThan(.5);
      }
    }
    const rails = trim.filter(p=>p.color==='#784120' || p.color==='#cd8c50');
    if (id==='building-boat-cabin') expect(rails).toHaveLength(0);
    else {
      expect(rails).toHaveLength(2);
      const y = rails.flatMap(p=>p.mesh!.vertices.map(v=>v[1]));
      expect(Math.min(...y)).toBeGreaterThan(.24);
      expect(Math.max(...y)).toBeLessThan(id==='building-sunset-cabin' ? .52 : .93);
    }
  }
});

it('uses the original pick surface and restores the catalog at long range', async () => {
  const ids = [lamp,PAVILION,PLANTER,cabins[0]!];
  await loadModels(ids);
  for (const id of ids) {
    const key = 'm:' + id;
    expect(structuralGroup(key)).toBe(true);
    const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
    const geo = groupModelGeometry(key,'full')!;
    const mat = new THREE.MeshLambertMaterial();
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    mesh.name = key;
    const pick = mesh.raycast;
    const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
    layer.update(groups, id === lamp ? 12 : 38, undefined, 55, true);
    expect(mesh.geometry).not.toBe(geo);
    expect(mesh.raycast).not.toBe(pick);
    if (id === lamp) {
      expect(mesh.geometry.getAttribute('position').count/3).toBeLessThan(400);
      expect(mesh.geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    }
    layer.update(groups,55);
    expect(mesh.geometry).toBe(geo);
    layer.dispose();
    expect(mesh.raycast).toBe(pick);
    mesh.dispose();
    mat.dispose();
  }
});

it('bounds the curved slate and ceramic tessellation and keeps source data unchanged', async () => {
  await loadModels([PLANTER,PAVILION]);
  for (const id of [PLANTER,PAVILION]) {
    const key = 'm:' + id;
    const source = JSON.stringify(getSpec(id));
    const geo = detailedModel(key,false,true)!;
    const original = groupModelGeometry(key,'full')!;
    geo.computeBoundingBox();
    expect(geo.boundingBox!.min.y).toBeCloseTo(original.boundingBox!.min.y,4);
    expect(geo.boundingBox!.max.y).toBeCloseTo(original.boundingBox!.max.y,4);
    expect(geo.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    expect(geo.getAttribute('position').count/3).toBeLessThan(id===PLANTER ? 2400 : 4550);
    expect(JSON.stringify(getSpec(id))).toBe(source);
    geo.dispose();
  }
});

it('keeps the three small garden details in the original pick shell and within one model batch', async () => {
  const ids = ['greenery-colorful-daisy-box', 'furniture-afternoon-garden-table', 'outdoor-rustic-wooden-fence'];
  await loadModels(ids);
  for (const id of ids) {
    const key = 'm:'+id+(id.startsWith('outdoor-') ? '|lone|-' : '');
    const snapshot = JSON.stringify(getSpec(id));
    const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
    const geo = groupModelGeometry(key,'full')!;
    const mat = new THREE.MeshLambertMaterial();
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    mesh.name = key;
    const pick = mesh.raycast;
    const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
    layer.update(groups,15,undefined,55,true);
    const detail = mesh.geometry;
    expect(detail,key).not.toBe(geo);
    expect(mesh.raycast,key).not.toBe(pick);
    expect(detail.hasAttribute('aObjFade')).toBe(true);
    expect(Array.isArray(mesh.material)).toBe(false);
    detail.computeBoundingBox();
    expect(detail.boundingBox!.min.y,key).toBeCloseTo(geo.boundingBox!.min.y,4);
    expect(detail.boundingBox!.max.y,key).toBeCloseTo(geo.boundingBox!.max.y,4);
    const delta = (detail.getAttribute('position').count - geo.getAttribute('position').count)/3;
    expect(delta,key).toBeLessThanOrEqual(id.startsWith('greenery-') ? -860 : id.startsWith('outdoor-') ? -24 : 0);
    if (id==='greenery-colorful-daisy-box') {
      // The pale original petals include components above the previous
      // hand-picked enamel limit. Check all catalogue pigments directly.
      const actual = detail.getAttribute('color');
      const colours = new Set<string>();
      for (let i=0; i<actual.count; i++) {
        colours.add(new THREE.Color().fromBufferAttribute(actual as THREE.BufferAttribute,i).getHexString());
      }
      for (const p of getSpec(id)!.parts.filter(p=>p.shape==='petal')) {
        expect(colours.has(p.color.slice(1))).toBe(true);
      }
    }
    expect(detail.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    expect(JSON.stringify(getSpec(id))).toBe(snapshot);
    layer.update(groups,32,undefined,55,true);
    expect(mesh.geometry).toBe(geo);
    layer.dispose();
    expect(mesh.raycast).toBe(pick);
    mesh.dispose();
    mat.dispose();
  }
  expect(detailedModel('m:outdoor-rustic-wooden-fence|corner|m')).toBeNull();
});

it('keeps the glazing gradient on the local window axes, including side bays', async () => {
  const id = 'building-peach-cabin';
  await loadModels([id]);
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  cabinGlass(parts);
  const geo = detailedModel('m:'+id)!;
  const c = geo.getAttribute('color');
  let v = 0;
  for (const yaw of [180,-90,0]) {
    const pane = parts.shift()!;
    expect(getSpec(id)!.parts).toContainEqual(pane);
    expect(pane.rotY === yaw).toBe(true);
    let bottom = 0, top = 0;
    for (const face of pane.mesh!.triangles) for (const i of face) {
      const [,y,z] = pane.mesh!.vertices[i]!;
      if (z>0 && y===0) bottom = Math.max(bottom,c.getY(v));
      if (z>0 && y===1) top = Math.max(top,c.getY(v));
      v++;
    }
    expect(bottom).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(1.25*bottom);
  }
  geo.dispose();
});

it('joins the pavilion shafts to their collars and reduces the pot without thinning the eight-fold bud', async () => {
  await loadModels([PAVILION,PLANTER]);
  const parts = getSpec(PAVILION)!.parts.map(p=>({...p}));
  pavilion(parts);
  const shafts = parts.filter(p=>p.color==='#934c46');
  expect(shafts).toHaveLength(12);
  const ranges = shafts.map(p=>p.mesh!.vertices.map(v=>v[1]));
  expect(ranges.filter(ys=>Math.min(...ys)===.513 && Math.max(...ys)===1.061)).toHaveLength(6);
  expect(ranges.filter(ys=>Math.min(...ys)===1.061 && Math.max(...ys)===1.851)).toHaveLength(6);
  const pot = planter(getSpec(PLANTER)!.parts);
  expect(pot[0]!.mesh!.vertices.length).toBe(40);
  expect(pot[2]!.mesh!.vertices[1]![2]*2).toBeCloseTo(.707,4);
  const bud = pot.find(p=>p.color==='#4fa3bf')!;
  expect(bud.mesh!.vertices.length).toBe(48);
  const geo = detailedModel('m:'+PLANTER,false,true)!;
  expect(geo.getAttribute('position').count/3).toBe(1700);
  geo.dispose();
});

it('varies the landing and leaf folds while mounting the raised diamonds on both window rails', async () => {
  const ids = ['building-bamboo-cabin','building-peach-cabin','building-starbay-cabin'];
  await loadModels(ids);
  const bonds = new Set<string>(), folds = new Set<string>();
  for (const id of ids) {
    const parts = getSpec(id)!.parts.map(p=>({...p}));
    cabin(parts);
    const stones = parts.filter(p=>p.size[1]===.015 && p.mesh?.triangles.length===22);
    const bond = [.104,.08,.056].map(y=>stones.filter(p=>Math.abs(p.pos[1]+.015-y)<.001).length);
    expect(bond.every(n=>n>=2 && n<=3)).toBe(true);
    expect(stones.length).toBeLessThanOrEqual(8);
    bonds.add(bond.join('/'));
    const diamonds = parts.filter(p=>p.size[0]===1 && p.mesh?.vertices.length===12 && p.mesh.triangles.length===16);
    expect(diamonds.map(p=>p.rotY || 0).sort((a,b)=>a-b)).toEqual([-90,0]);
    for (const d of diamonds) {
      const rail = parts.find(p=>p.rotY===d.rotY && p.shape==='box' && p.size[0]===.92)!;
      const axis = d.rotY===-90 ? 0 : 2;
      expect(Math.abs(d.pos[axis]-rail.pos[axis])).toBeCloseTo(rail.size[2]/2,5);
      expect(d.pos[1]-rail.pos[1]).toBeCloseTo(rail.size[1]/2,5);
    }
    const bands = parts.filter(p=>p.mesh?.vertices.length===16 && p.mesh.triangles.length===28);
    expect(bands.length).toBeGreaterThanOrEqual(8);
    leafShingles(parts,4);
    const tips = parts.filter(p=>p.mesh?.vertices.length===17 && p.mesh.triangles.length===30);
    expect(tips.length).toBeGreaterThan(30);
    folds.add(JSON.stringify(tips.map(p=>p.mesh!.vertices[15])));
  }
  expect(bonds.size).toBe(3);
  expect(folds.size).toBe(3);
});

it('keeps a closed six-sided pavilion finial at the original cap height with fewer faces', async () => {
  await loadModels([PAVILION]);
  const parts = getSpec(PAVILION)!.parts.map(p=>({...p}));
  const top = parts.find(p=>p.pos[1]===3.25)!;
  const count = top.mesh!.triangles.length;
  pavilion(parts);
  const cap = parts.filter(p=>p.pos[1]===3.25);
  const faces = cap.flatMap(p=>p.mesh!.triangles);
  expect(faces.length).toBeLessThan(count);
  expect(cap[0]!.mesh!.vertices).toBe(cap[1]!.mesh!.vertices);
  const points = cap[0]!.mesh!.vertices;
  expect(Math.max(...points.map(v=>v[1]))).toBe(1);
  expect(Math.max(...points.map(v=>Math.hypot(v[0],v[2])))).toBeCloseTo(.5);
  const edges = new Set<string>();
  for (const t of faces) for (let i=0;i<3;i++) {
    const a = t[i]!, b = t[(i+1)%3]!;
    if (!edges.delete(b+','+a)) edges.add(a+','+b);
  }
  expect(edges.size).toBe(0);
});

it('distinguishes pine keels from the twin lobes on peach eaves at the same triangle budget', async () => {
  const ids = ['building-pine-cabin','building-peach-cabin'];
  await loadModels(ids);
  function tips(id: string) {
    const parts = getSpec(id)!.parts.map(p=>({...p}));
    leafShingles(parts,4);
    const leaves = parts.filter(p=>p.mesh?.triangles===parts.at(-1)!.mesh!.triangles);
    return leaves.map(p=>{
      const {vertices,triangles} = p.mesh!;
      expect(triangles.length).toBe(30);
      return vertices[15]![1] - (vertices[13]![1]+vertices[14]![1])/2;
    });
  }
  const pine = tips(ids[0]!), peach = tips(ids[1]!);
  expect(pine.length).toBeGreaterThan(20);
  expect(Math.min(...pine)).toBeGreaterThan(.23);
  expect(peach.filter(d=>d<-.06).length).toBeGreaterThanOrEqual(6);
  expect(Math.max(...peach)).toBeLessThan(.14);
});
