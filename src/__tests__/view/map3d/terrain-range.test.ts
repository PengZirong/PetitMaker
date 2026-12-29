import { expect, it } from 'vitest';
import * as THREE from 'three';
import { trimTerrain } from '../../../view/map3d/draw/terrain-range';
import { drawLevelSheet } from '../../../view/map3d/draw/level-sheet';
import { finishMaterial } from '../../../view/map3d/assets/finish';

function setup() {
  const geo = new THREE.PlaneGeometry(8,32,8,32).rotateX(-Math.PI/2);
  const mat = new THREE.MeshLambertMaterial({ transparent: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  const camera = new THREE.PerspectiveCamera(30,1,.1,400);
  const original = geo.index!.array.slice();
  let draws = 0;
  mesh.onBeforeRender = () => { draws++; };
  drawLevelSheet(mesh,()=>true);
  const restore = trimTerrain(mesh);
  const draw = (z: number, override?: THREE.Material) => {
    camera.position.set(0,10,z);
    camera.lookAt(0,0,z-.01);
    camera.updateMatrixWorld();
    const args: Parameters<typeof mesh.onBeforeRender> =
      [{} as THREE.WebGLRenderer, new THREE.Scene(), camera, geo, override ?? mat, new THREE.Group()];
    const previous = draws, range = { ...geo.drawRange };
    mesh.onBeforeRender(...args);
    const current = { ...geo.drawRange };
    mesh.onAfterRender(...args);
    expect(draws).toBe(previous+1);
    expect(geo.index!.version).toBe(0);
    expect(geo.index!.array).toEqual(original);
    expect(mat.side).toBe(THREE.DoubleSide);
    expect(geo.drawRange).toEqual(range);
    return current;
  };
  return { mesh, geo, mat, camera, draw, restore };
}

it('trims just the hidden rows of a sheet, retaining shadow, picking and override geometry', () => {
  const { mesh, geo, mat, camera, draw, restore } = setup();
  const full = {start:0,count:Infinity};
  // A ten cell overhead view at 30° admits three rows on either side.
  expect(draw(0)).toEqual({start:13*48,count:6*48});
  expect(draw(0)).toEqual({start:13*48,count:6*48});
  expect(draw(8)).toEqual({start:21*48,count:6*48});
  expect(draw(36).count).toBe(0);
  expect(draw(0,new THREE.MeshBasicMaterial())).toEqual(full);
  mesh.onBeforeShadow({} as THREE.WebGLRenderer, new THREE.Scene(), camera, new THREE.OrthographicCamera(), geo, mat, new THREE.Group());
  expect(geo.drawRange).toEqual(full);
  const ray = new THREE.Raycaster(new THREE.Vector3(0,5,-12),new THREE.Vector3(0,-1,0));
  expect(ray.intersectObject(mesh).length).toBeGreaterThan(0);
  geo.setDrawRange(48,96);
  expect(draw(12)).toEqual({start:48,count:96});
  geo.setDrawRange(0,Infinity);
  restore();
  expect(draw(0)).toEqual(full);
  geo.dispose();
  mat.dispose();
});

it('tracks world motion and projection offsets without clipping partial blocks', () => {
  const { mesh, geo, mat, camera, draw } = setup();
  const before = draw(0);
  mesh.position.z = 5;
  mesh.updateMatrixWorld();
  expect(draw(0).start).toBe(before.start-5*48);
  camera.setViewOffset(1280,720,0,0,1280,360);
  const upper = draw(0);
  camera.setViewOffset(1280,720,0,360,1280,360);
  const lower = draw(0);
  expect(upper.start).toBeLessThan(lower.start);
  expect(upper.start+upper.count).toBeGreaterThanOrEqual(lower.start);
  geo.dispose();
  mat.dispose();
});

it('keeps wind, leaning rock and wash displacements outside the rigid cull', () => {
  const texture = new THREE.Texture();
  for (const surface of ['house','bench','canvas','pier','moss'] as const) {
    const mat = finishMaterial(undefined,texture,surface);
    expect(mat.userData.rigidCatalog).toBe(surface === 'house' || surface === 'bench');
    mat.dispose();
  }
  texture.dispose();
});
