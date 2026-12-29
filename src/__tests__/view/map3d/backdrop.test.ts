import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Backdrop } from '../../../view/map3d/atmosphere/backdrop';

it('covers only sky samples before water and restores the editor even on a failed draw', () => {
  const quad = new THREE.PlaneGeometry(2,2), sky = new THREE.Texture();
  const backdrop = new Backdrop(quad), camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene();
  scene.background = sky;
  const stock = { render() {
    expect(scene.children).toHaveLength(0);
    expect(scene.background).toBe(sky);
  } } as unknown as THREE.WebGLRenderer;
  backdrop.draw(stock,scene,camera);
  sky.name = 'preview-sky-strip';
  sky.offset.set(.31,-.16);
  sky.repeat.set(.4,.7);
  const draw = { render() {
    expect(scene.background).toBeNull();
    const mesh = scene.children[0] as THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
    expect(mesh.renderOrder).toBeGreaterThan(1);
    expect(mesh.renderOrder).toBeLessThan(2);
    expect(mesh.material.depthWrite).toBe(false);
    expect(mesh.material.depthTest).toBe(true);
    expect(mesh.material.uniforms.t2D!.value).toBe(sky);
    expect(mesh.material.uniforms.uvTransform!.value.elements[6]).toBe(.31);
    throw new Error('interrupted');
  } } as unknown as THREE.WebGLRenderer;
  expect(() => backdrop.draw(draw,scene,camera)).toThrow('interrupted');
  stock.render(scene,camera);
  scene.overrideMaterial = new THREE.MeshBasicMaterial();
  backdrop.draw(stock,scene,camera);
  scene.overrideMaterial.dispose();
  backdrop.dispose();
  quad.dispose();
  sky.dispose();
});
