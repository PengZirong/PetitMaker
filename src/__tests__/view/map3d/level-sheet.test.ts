import * as THREE from 'three';
import { expect, it } from 'vitest';
import { drawLevelSheet } from '../../../view/map3d/draw/level-sheet';

function sheet(index: number[], height = 0, tier = false) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tier
    ? [0,0,0, 0,0,1, 1,0,1, 2,height,0, 2,height,1, 3,height,1]
    : [0,0,0, 0,0,1, 1,0,1, 1,height,0],3));
  geo.setIndex(index);
  const mat = new THREE.MeshLambertMaterial({ transparent: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  let seen = 0, active = true;
  mesh.onBeforeRender = () => { seen++; };
  drawLevelSheet(mesh, () => active);
  return (y: number, preview = true, override?: THREE.Material) => {
    active = preview;
    const camera = new THREE.PerspectiveCamera();
    camera.position.y = y;
    camera.updateMatrixWorld();
    const material = override ?? mat;
    const args: Parameters<typeof mesh.onBeforeRender> =
      [{} as THREE.WebGLRenderer, new THREE.Scene(), camera, geo, material, new THREE.Group()];
    const count = seen;
    mesh.onBeforeRender(...args);
    const side = material.side;
    mesh.onAfterRender(...args);
    expect(seen).toBe(count + 1);
    expect(mat.side).toBe(THREE.DoubleSide);
    return side;
  };
}

it('submits the occupied face of flat HQ sheets and restores the shared material', () => {
  const up = sheet([0,1,2,0,2,3]), down = sheet([0,2,1,0,3,2]);
  expect(up(1)).toBe(THREE.FrontSide);
  expect(down(1)).toBe(THREE.BackSide);
  expect(up(1,false)).toBe(THREE.DoubleSide);
  expect(up(-1)).toBe(THREE.DoubleSide);
  expect(up(1,true,new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).toBe(THREE.DoubleSide);
  expect(up(1)).toBe(THREE.FrontSide);
});

it('uses a single side only above all flat levels in a road or water batch', () => {
  const tier = sheet([0,1,2,3,4,5],2,true);
  expect(tier(3)).toBe(THREE.FrontSide);
  expect(tier(2)).toBe(THREE.DoubleSide);
  expect(tier(1)).toBe(THREE.DoubleSide);
  expect(tier(3,false)).toBe(THREE.DoubleSide);
  expect(sheet([0,1,2,3,5,4],2,true)(3)).toBe(THREE.DoubleSide);
});

it('keeps mixed winding and sloped water or road geometry in the original passes', () => {
  expect(sheet([0,1,2,0,3,2])(2)).toBe(THREE.DoubleSide);
  expect(sheet([0,1,2,0,2,3],.1)(2)).toBe(THREE.DoubleSide);
});
