import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { addProximityFade, ensureFadeRadius, type ProximityFade } from '../draw/proximity-fade';

export interface Replacement {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  dispose(): void;
}

/** Preserve the original center and contact plane, including the negative foot of a bridge.
 * One static mesh and a single atlas material keep the instance draw count unchanged. */
export function fitReplacement(root: THREE.Group, bounds: THREE.Box3, fade: ProximityFade): Replacement {
  const meshes: THREE.Mesh[] = [];
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.updateMatrixWorld();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    meshes.push(child);
    for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
      materials.add(mat);
      for (const prop of Object.values(mat)) if (prop instanceof THREE.Texture) textures.add(prop);
    }
  });
  const dispose = () => {
    for (const mesh of meshes) mesh.geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) {
      texture.dispose();
      if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close();
    }
  };
  try {
    const mesh = meshes[0];
    if (!mesh || meshes.length !== 1 || mesh instanceof THREE.SkinnedMesh || mesh instanceof THREE.InstancedMesh
      || mesh.morphTargetInfluences || !(mesh.material instanceof THREE.MeshStandardMaterial)) {
      throw new Error('Expected a single static, PBR atlas mesh');
    }
    const geometry = mesh.geometry;
    if (mesh.matrixWorld.determinant() <= 0) throw new Error('Apply mirrored or singular transforms before export');
    geometry.applyMatrix4(mesh.matrixWorld);
    if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const source = geometry.boundingBox!;
    const scale = bounds.getSize(new THREE.Vector3()).divide(source.getSize(new THREE.Vector3()));
    if (!scale.toArray().every(v => v > 0 && Number.isFinite(v))) throw new Error('Invalid replacement bounds');
    geometry.translate(-source.min.x, -source.min.y, -source.min.z);
    geometry.scale(scale.x, scale.y, scale.z);
    geometry.translate(bounds.min.x, bounds.min.y, bounds.min.z);
    ensureFadeRadius(geometry);
    addProximityFade(mesh.material, fade);
    return { geometry, material: mesh.material, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

/** The library only contains build-time reviewed, self-contained files. Texture data and
 * buffers reside inside the GLB or in data URIs. The optional Basis decoder is site-local. */
export function createLoader(renderer: THREE.WebGLRenderer) {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    if (/^(data:|blob:)/.test(url)) return url;
    throw new Error('Embed buffers and textures in the asset');
  });
  const basis = new KTX2Loader().setTranscoderPath(import.meta.env.BASE_URL + 'basis/').detectSupport(renderer);
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis);
  return {
    async read(url: string, box: THREE.Box3, fade: ProximityFade): Promise<Replacement> {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Asset HTTP ' + response.status);
      const gltf = await loader.parseAsync(await response.arrayBuffer(), '');
      return fitReplacement(gltf.scene, box, fade);
    },
    dispose: () => basis.dispose(),
  };
}
