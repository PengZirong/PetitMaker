import * as THREE from 'three';
import { expect, it } from 'vitest';
import { DEFAULT_MAP } from '../../../config/maps';
import { detailedModel } from '../../../view/map3d/assets/craft';
import { finishMaterial, surfaceOf } from '../../../view/map3d/assets/finish';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { outsideFade } from '../../../view/map3d/draw/solid-range';
import { bridgeDeckY } from '../../../view/map3d/geometry/coords';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';

const bridges = ['bridge-light-wood', 'bridge-plank'];

it('keeps the six-cell garden bridge opaque from the K focus camera and pickable at deck level', async () => {
  await loadModels(bridges);
  const key = 'm:bridge-light-wood';
  const geo = groupModelGeometry(key, 'full')!;
  const original = new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  const mesh = new THREE.InstancedMesh(geo,original,1);
  mesh.name = key;
  const center = new THREE.Vector3(55+3-DEFAULT_MAP.width/2,bridgeDeckY(0),46+1-DEFAULT_MAP.height/2);
  const eye = new THREE.Vector3(-28.704511,6.843938,-15.747664);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeScale(6,1,2).setPosition(center));
  const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
  const fade = createProximityFade(), layer = new AssetLayer({} as THREE.WebGLRenderer,fade,()=>{});
  const raycast = mesh.raycast;
  layer.update(groups,16,eye,36,true);
  const detail = mesh.geometry;
  const radius = detail.getAttribute('aObjFade').getW(0);
  expect(eye.distanceTo(center)-radius*6).toBeLessThan(3);
  expect(mesh.material.customProgramCacheKey()).toMatch(/^solid-/);
  const ray = new THREE.Raycaster(center.clone().add(new THREE.Vector3(.16,3,0)),new THREE.Vector3(0,-1,0));
  expect(ray.intersectObject(mesh)[0]?.instanceId).toBe(0);
  layer.update(groups,2,center,36,true);
  expect(mesh.material.customProgramCacheKey()).not.toMatch(/^solid-/);
  expect(mesh.geometry).toBe(detail);
  layer.dispose();
  expect(mesh.material).toBe(original);
  expect(mesh.geometry).toBe(geo);
  expect(mesh.raycast).toBe(raycast);
  mesh.dispose();
  original.dispose();
});

it('tests both rotated approaches and every occupied span before enabling solid draws', async () => {
  await loadModels(bridges);
  for (const id of bridges) {
    const geo = detailedModel('m:'+id)!;
    const mesh = new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),2);
    const fade = createProximityFade();
    const turn = new THREE.Matrix4().makeRotationY(Math.PI/2).scale(new THREE.Vector3(8,1,2));
    mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-18,0,0));
    mesh.setMatrixAt(1,turn.setPosition(10,1,5));
    geo.computeBoundingBox();
    const world = geo.boundingBox!.clone().applyMatrix4(turn);
    for (const axis of ['x','y','z'] as const) {
      for (const side of [-1,1]) {
        const eye = world.getCenter(new THREE.Vector3());
        eye[axis] = (side<0 ? world.min : world.max)[axis]+side*3.04;
        expect(outsideFade(mesh,geo,fade,eye)).toBe(false);
        eye[axis] += side*.02;
        expect(outsideFade(mesh,geo,fade,eye)).toBe(true);
      }
    }
    mesh.dispose();
    mesh.material.dispose();
    geo.dispose();
  }
});

it('binds the submitted bridge bounds and preserves the first-person and obstruction masks', async () => {
  await loadModels(bridges);
  const renderer = {} as THREE.WebGLRenderer;
  const texture = new THREE.Texture(), fade = createProximityFade();
  const timber = finishMaterial(fade,texture,'timber');
  for (const id of bridges) {
    const key = 'm:'+id, geo = detailedModel(key)!;
    const mat = finishMaterial(fade,texture,surfaceOf(key));
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    const shader = {uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,
      fragmentShader:THREE.ShaderLib.lambert.fragmentShader} as Parameters<typeof mat.onBeforeCompile>[0];
    mat.onBeforeCompile(shader,renderer);
    expect(mat.customProgramCacheKey()).not.toBe(timber.customProgramCacheKey());
    expect(shader.vertexShader).toContain('uFadeHalf');
    expect(shader.vertexShader).not.toContain('float fadeScale');
    expect(shader.fragmentShader).toContain('length( vFadeView )');
    expect(shader.fragmentShader).toContain('fadeTube');
    for (const g of [geo,groupModelGeometry(key,'full')!]) {
      mat.onBeforeRender(renderer,new THREE.Scene(),new THREE.PerspectiveCamera(),g,mesh,new THREE.Group());
      expect(shader.uniforms.uFadeCenter!.value).toEqual(g.boundingBox!.getCenter(new THREE.Vector3()));
      expect(shader.uniforms.uFadeHalf!.value).toEqual(g.boundingBox!.getSize(new THREE.Vector3()).multiplyScalar(.5));
    }
    const far = new THREE.Vector3(12,13,15);
    fade.atLens(.1,.6);
    expect(shader.uniforms.uFadeMode!.value).toBe(1);
    expect(outsideFade(mesh,geo,fade,far)).toBe(false);
    fade.atLens(.1,.6,new THREE.Vector3(0,-1,-7));
    expect(shader.uniforms.uFadeMode!.value).toBe(2);
    expect(outsideFade(mesh,geo,fade,far)).toBe(false);
    fade.byObject();
    expect(outsideFade(mesh,geo,fade,far)).toBe(true);
    mesh.dispose();
    mat.dispose();
    geo.dispose();
  }
  timber.dispose();
  texture.dispose();
});

it('maps both solid and fading garden bridges by the fourteen authored slats', async () => {
  await loadModels(bridges);
  const key = 'm:bridge-light-wood';
  const shape = detailedModel(key)!;
  const p = shape.getAttribute('position'), n = shape.getAttribute('normal');
  const hits = new Set<number>();
  const c = shape.getAttribute('color');
  const postDepths = new Set<number>();
  let postVertices = 0;
  for (let i=0;i<p.count;i++) {
    // Two faces per side, four sides per upright. None of the top,
    // bottom, diagonal or horizontal pieces should take the post UVs.
    if (c.getX(i)>.5 && Math.abs(Math.abs(p.getZ(i))-.44)>=.001 && Math.abs(n.getY(i))<.1) {
      postDepths.add(Number(Math.abs(p.getZ(i)).toFixed(4)));
      postVertices++;
    }
    if (Math.abs(Math.abs(p.getZ(i))-.44)<.001 && n.getY(i)>.4) hits.add(Math.floor(p.getX(i)*14+7));
  }
  expect(postVertices).toBe(14*4*6);
  expect(postDepths).toEqual(new Set([.398,.4085,.4515,.462]));
  expect([...hits].sort((a,b)=>a-b)).toEqual(Array.from({length:14},(_,i)=>i));
  const texture = new THREE.Texture();
  for (const fade of [undefined,createProximityFade()]) {
    const timber = finishMaterial(fade,texture,'timber');
    const span = finishMaterial(fade,texture,surfaceOf(key));
    expect(span.customProgramCacheKey()).not.toBe(timber.customProgramCacheKey());
    const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<typeof span.onBeforeCompile>[0];
    span.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    expect(shader.vertexShader).toContain('vSlat = vec2(position.x*14.');
    expect(shader.fragmentShader).toContain('float board = floor(vSlat.x);');
    expect(shader.vertexShader).toContain('upright ? -pitch');
    expect(shader.fragmentShader).toContain('craftUV = vec2(.51*vLocalPart.y,');
    timber.dispose();
    span.dispose();
  }
  texture.dispose();
  shape.dispose();
});
