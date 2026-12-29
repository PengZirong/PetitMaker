import * as THREE from 'three';

// One R8 lattice per preview, shared by land, falling water and every ocean
// strip. Keep the texel centres in world space as the camera crosses zero.
const size = 512;
const fields = new WeakMap<object, { texture: THREE.DataTexture; count: number }>();
let lattice: Uint8Array<ArrayBuffer> | undefined;

function values() {
  if (lattice) return lattice;
  lattice = new Uint8Array(size * size);
  // Fixed seed. The editor and exports should
  // sample the same patch of ground on every device and after a restore.
  let bits = 0x5f121bce;
  for (let i = 0; i < lattice.length; i++) {
    bits ^= bits << 13;
    bits ^= bits >>> 17;
    bits ^= bits << 5;
    lattice[i] = bits >>> 24;
  }
  return lattice;
}

export function acquireLattice(owner: object) {
  let field = fields.get(owner);
  if (!field) {
    const texture = new THREE.DataTexture(values(), size, size, THREE.RedFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    field = { texture, count: 0 };
    fields.set(owner, field);
  }
  field.count++;
  const entry = field;
  let active = true;
  return {
    texture: entry.texture,
    release() {
      if (!active) return;
      active = false;
      if (--entry.count) return;
      fields.delete(owner);
      entry.texture.dispose();
    },
  };
}

export const valueNoise = /* glsl */ `
uniform sampler2D uLattice;
float meadowNoise(vec2 p) {
  vec2 f = fract(p);
  vec2 eased = f*f*(3.-2.*f);
  // This texture has one level. Avoid implicit derivatives in divergent
  // ground, river and coast branches at the edge of a material.
  return textureLod(uLattice,(floor(p)+.5+eased) / ${size}.0,0.).r;
}
`;
