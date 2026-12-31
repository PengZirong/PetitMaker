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

it('compacts interleaved terrain only for the colour pass, preserving clipped triangles, shadows and ray tests', () => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -7,0,0, 7,0,0, 0,10,0, // all vertices outside, but no common rejecting plane
    5,0,0, 6,0,0, 5,1,0,   // entirely to the right
    0,-1,0, 1,-1,0, 0,0,0,
  ],3));
  const indices = Array.from({length:128},()=>[0,1,2,3,4,5,6,7,8]).flat();
  geo.setIndex(indices);
  const original = geo.index!, source = original.array;
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.Mesh(geo,material), camera = new THREE.PerspectiveCamera(65,1,.1,80);
  camera.position.z = 6;
  camera.updateMatrixWorld();
  const renderer = {} as THREE.WebGLRenderer, scene = new THREE.Scene(), group = new THREE.Group();
  const shadow = mesh.onBeforeShadow, restore = trimTerrain(mesh,true);
  function render(compact: boolean, mat: THREE.Material = material) {
    mesh.onBeforeRender(renderer,scene,camera,geo,mat,group);
    expect(geo.index).toBe(original);
    expect(geo.index!.array.byteLength).toBe(source.byteLength);
    if (compact) {
      expect(geo.drawRange).toEqual({start:0,count:128*6});
      expect([...geo.index!.array.slice(0,128*6)]).toEqual(Array.from({length:128},()=>[0,1,2,6,7,8]).flat());
    } else {
      expect(geo.index!.array).toBe(source);
      if (mat === material && geo.index === original) {
        expect(geo.drawRange).toEqual({start:0,count:indices.length});
      }
    }
    mesh.onAfterRender(renderer,scene,camera,geo,mat,group);
    expect(geo.drawRange).toEqual({start:0,count:Infinity});
    expect(geo.index!.array).toBe(source);
    expect([...source]).toEqual(indices);
  }
  render(true);
  const version = original.version;
  render(true);
  expect(original.version).toBe(version);
  mesh.onBeforeShadow(renderer,scene,camera,new THREE.OrthographicCamera(),geo,material,group);
  expect(original.array).toBe(source);
  expect(original.version).toBe(version+1);
  render(true);
  expect(original.version).toBe(version+2);
  const override = new THREE.MeshBasicMaterial();
  render(false,override);
  expect(original.version).toBe(version+3);
  render(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(5.25,.25,6),new THREE.Vector3(0,0,-1));
  expect(ray.intersectObject(mesh).filter(hit => hit.face?.a === 3)).toHaveLength(128);
  const moving = original.version;
  for (const step of [.125,.125,.125,.125,-.125,-.125,-.125,-.125]) {
    camera.position.x += step;
    camera.updateMatrixWorld();
    render(false);
    expect(original.version).toBe(moving+1); // restore once, no further index writes
  }
  mesh.onBeforeShadow(renderer,scene,camera,new THREE.OrthographicCamera(),geo,material,group);
  render(false,override);
  expect(original.version).toBe(moving+1);
  // The next colour pass must reconstruct its own clipping planes.
  const other = setup();
  other.draw(36);
  render(true);
  render(true);
  expect(original.version).toBe(moving+2);
  other.restore();
  other.geo.dispose();
  other.mat.dispose();

  // A projection-only cut must show the previously excluded triangle
  // immediately. No new compact upload is needed for this wider view.
  camera.fov = 120;
  camera.updateProjectionMatrix();
  render(false);
  render(false);
  expect(original.version).toBe(moving+3);
  camera.fov = 65;
  camera.updateProjectionMatrix();
  render(false);
  render(true);
  expect(original.version).toBe(moving+4);

  // An external partial write while packed must restore the full buffer.
  original.addUpdateRange(0,3);
  mesh.onBeforeShadow(renderer,scene,camera,new THREE.OrthographicCamera(),geo,material,group);
  expect(original.updateRanges).toHaveLength(0);
  expect(original.version).toBe(moving+5);
  render(true);
  expect(original.version).toBe(moving+6);
  camera.position.z = 20;
  camera.updateMatrixWorld();
  render(false);
  restore();
  expect(mesh.onBeforeShadow).toBe(shadow);
  // Edits replace a chunk even while the old one is waiting to settle.
  // No missing prefix may leak into the new geometry's initial frame.
  const edited = geo.clone();
  const replacement = new THREE.Mesh(edited,material);
  const fresh = trimTerrain(replacement,true);
  const full = edited.index!.array;
  camera.position.z = 6;
  camera.updateMatrixWorld();
  replacement.onBeforeRender(renderer,scene,camera,edited,material,group);
  expect(edited.drawRange).toEqual({start:0,count:128*6});
  replacement.onAfterRender(renderer,scene,camera,edited,material,group);
  expect(edited.index!.array).toBe(full);
  expect([...full]).toEqual(indices);
  const packedVersion = edited.index!.version;
  fresh();
  expect(edited.index!.version).toBe(packedVersion+1);
  edited.dispose();
  geo.dispose();
  material.dispose();
  override.dispose();
});

it('pans through the unused tail without hiding newly visible blocks or rewriting the tight prefix', () => {
  const geo = new THREE.BufferGeometry();
  // The first sixteen triangles form a whole block outside the initial
  // frustum. Repeated central faces ensure all coarse blocks after it survive.
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    4,0,0, 4.2,0,0, 4,.2,0,
    0,0,0, 1,0,0, 0,1,0,
    9,0,0, 10,0,0, 9,1,0,
  ],3));
  const edge = Array.from({length:16},()=>[0,1,2]).flat();
  const center = Array.from({length:32},()=>[3,4,5]).flat();
  const all = edge.concat(Array.from({length:32},()=>[3,4,5,6,7,8,6,7,8,6,7,8,6,7,8,6,7,8]).flat());
  geo.setIndex(all);
  const material = new THREE.MeshLambertMaterial();
  const camera = new THREE.PerspectiveCamera(60,1,.1,80);
  const mesh = new THREE.Mesh(geo,material), index = geo.index!, source = index.array;
  const renderer = {} as THREE.WebGLRenderer, scene = new THREE.Scene(), group = new THREE.Group();
  const restore = trimTerrain(mesh,true);
  function draw(x: number, expected: number[]) {
    camera.position.set(x,0,6);
    camera.updateMatrixWorld();
    mesh.onBeforeRender(renderer,scene,camera,geo,material,group);
    const { start, count } = geo.drawRange;
    expect([...index.array.slice(start,start+count)]).toEqual(expected);
    mesh.onAfterRender(renderer,scene,camera,geo,material,group);
    expect(index.array).toBe(source);
    expect([...source]).toEqual(all);
    expect(geo.drawRange).toEqual({start:0,count:Infinity});
    return index.version;
  }
  const attr = geo.getAttribute('position'), get = attr.getX.bind(attr);
  let reads = 0;
  attr.getX = i => { reads++; return get(i); };
  const version = draw(0,center);
  expect(reads).toBeGreaterThan(0);
  reads = 0;
  const wider = edge.concat(center);
  expect(draw(.75,wider)).toBe(version);
  expect(draw(1,wider)).toBe(version);
  expect(draw(0,center)).toBe(version);
  expect(draw(0,center)).toBe(version);
  expect(draw(1,wider)).toBe(version);
  expect(reads).toBe(0);
  expect(draw(1,wider)).toBe(version+1); // new stationary prefix
  expect(reads).toBe(attr.count);
  reads = 0;
  // Shadow must return to the complete buffer, also during a pan.
  expect(draw(.75,wider)).toBe(version+1);
  mesh.onBeforeShadow(renderer,scene,camera,new THREE.OrthographicCamera(),geo,material,group);
  expect(index.array).toBe(source);
  expect(index.version).toBe(version+2);
  // Back at the last settled lens after shadow. Its GPU copy was
  // invalidated, but the CPU copy can upload again without a rescan.
  expect(draw(1,all)).toBe(version+2);
  expect(draw(1,wider)).toBe(version+3);
  expect(reads).toBe(0);
  // A large translation must expose the far-right triangles immediately.
  expect(draw(6,all)).toBe(version+4);
  expect(draw(0,all.slice(edge.length))).toBe(version+4);
  expect(draw(0,center)).toBe(version+5);
  camera.fov = 135;
  camera.updateProjectionMatrix();
  expect(draw(0,all)).toBe(version+6);
  expect(draw(0,all)).toBe(version+6);
  expect(reads).toBe(2*attr.count);
  reads = 0;
  // A failed compaction at the wide lens is also remembered.
  expect(draw(.5,all)).toBe(version+6);
  expect(draw(0,all)).toBe(version+6);
  expect(draw(0,all)).toBe(version+6);
  expect(reads).toBe(0);
  restore();
  geo.dispose();
  material.dispose();
});
