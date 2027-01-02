import * as THREE from 'three';

// Catalogue lighting assumes all pigment comes from vertex colours. A
// texture or tint can be assigned in place without changing Material.version.
// Check the live source on cache hits too, without enumerating properties.
export function catalogPaint(m: THREE.Material | THREE.Material[]): m is THREE.MeshLambertMaterial {
  return m instanceof THREE.MeshLambertMaterial && m.vertexColors &&
    m.visible && m.colorWrite && !m.wireframe && m.opacity === 1 && !m.transparent && !m.alphaTest &&
    !m.alphaHash && !m.alphaToCoverage && m.blending === THREE.NormalBlending &&
    m.depthWrite && m.depthTest && m.depthFunc === THREE.LessEqualDepth &&
    !m.stencilWrite && !m.polygonOffset && !m.clippingPlanes && m.fog && m.toneMapped && !m.dithering &&
    m.color.r === 1 && m.color.g === 1 && m.color.b === 1 &&
    !m.map && !m.alphaMap && !m.normalMap && !m.bumpMap && !m.displacementMap &&
    !m.emissiveMap && !m.lightMap && !m.aoMap && !m.specularMap && !m.envMap &&
    !m.emissive.r && !m.emissive.g && !m.emissive.b;
}

// Building and flower variants clone the source face modes. Refresh those
// variants if the editor changes the face modes on an existing material.
export function sameCatalogFaces(source: THREE.MeshLambertMaterial, variant: THREE.Material): boolean {
  return variant instanceof THREE.MeshLambertMaterial && source.side === variant.side &&
    source.shadowSide === variant.shadowSide && source.flatShading === variant.flatShading;
}
