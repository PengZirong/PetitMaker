import * as THREE from 'three';
import { expect, it } from 'vitest';
import { ContactLayer } from '../../../view/map3d/lighting/contact';
import type { InstanceGroup } from '../../../view/map3d/layers/object-layer';
import { modelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';
import { ROAD_DECAL_LIFT } from '../../../view/map3d/geometry/coords';

it('fits the contact crease to all seven planted corners under rotation and unequal scale', async () => {
  const ids = ['tree-apple','tree-plum','tree-mango','tree-avocado','tree-fir','tree-ginkgo','tree-peach','tree-flame'];
  await loadModels(ids);
  const scene = new THREE.Scene(), layer = new ContactLayer(scene);
  const material = new THREE.MeshLambertMaterial();
  const transform = new THREE.Matrix4().makeRotationY(.68).scale(new THREE.Vector3(.77,1,1.2)).setPosition(3,2,-5);
  const groups = new Map(ids.map((id): [string, InstanceGroup] => {
    const geo = modelGeometry(id)!;
    const mesh = new THREE.InstancedMesh(geo,material,1);
    mesh.setMatrixAt(0,transform);
    return ['m:'+id, {geo,mesh,capacity:1,isModel:true,instances:[],boundsStale:false}];
  }));
  layer.update(groups,new THREE.Vector3(),true);
  expect(scene.children).toHaveLength(1);
  const batch = scene.children[0] as THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  expect(batch.count).toBe(ids.length);
  const shader = batch.material.fragmentShader;
  const normals = [[0,1], ...Array.from(shader.matchAll(/dot\(p,vec2\(([\d.]+),(-?[\d.]+)\)\)/g),
    m => [Number(m[1]),Number(m[2])])];
  expect(normals).toHaveLength(4);
  const apothem = Number(/reach,face-([\d.]+)/.exec(shader)![1]);
  const frame = new THREE.Matrix4(), point = new THREE.Vector3();
  for (const [i,{geo,mesh}] of [...groups.values()].entries()) {
    expect(batch.geometry.getAttribute('footprint').getX(i)).toBe(34);
    batch.getMatrixAt(i,frame);
    expect(frame.elements[13]).toBeCloseTo(2+ROAD_DECAL_LIFT+.006);
    frame.invert().multiply(transform);
    const p = geo.getAttribute('position'), corners = new Set<string>();
    for (let j = 0; j < p.count; j++) {
      if (Math.abs(p.getY(j)) > .0001) continue;
      point.fromBufferAttribute(p,j).applyMatrix4(frame);
      if (Math.hypot(point.x,point.z) < .001) continue;
      corners.add(Math.round(point.x*1000)+'/'+Math.round(point.z*1000));
      // Plane UV maps local X to +U and local Z to -V.
      const face = Math.max(...normals.map(n => 2*(Math.abs(point.x)*n[0]! - point.z*n[1]!)));
      expect(face).toBeCloseTo(apothem,4);
    }
    expect(corners.size).toBe(7);
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(material);
    expect(mesh.instanceMatrix.version).toBe(0);
    mesh.dispose();
  }
  layer.dispose();
  material.dispose();
});

it('keeps thin stems on the soft footprint and skips hidden roots', async () => {
  await loadModels(['tree-apple-sapling']);
  const geo = modelGeometry('tree-apple-sapling')!;
  const mesh = new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial(),2);
  mesh.setMatrixAt(1,new THREE.Matrix4().makeScale(0,0,0));
  const group = {geo,mesh,capacity:2,isModel:true,instances:[],boundsStale:false};
  const scene = new THREE.Scene(), layer = new ContactLayer(scene);
  layer.update(new Map([['m:tree-apple-sapling',group],['m:tree-apple',group]]),new THREE.Vector3(),true);
  const batch = scene.children[0] as THREE.InstancedMesh;
  expect(batch.count).toBe(2);
  expect(Array.from(batch.geometry.getAttribute('footprint').array.slice(0,2))).toEqual([0,0]);
  layer.dispose();
  mesh.material.dispose();
  mesh.dispose();
});
