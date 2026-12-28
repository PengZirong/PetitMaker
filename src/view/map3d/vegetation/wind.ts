/** Use one prevailing wind for the whole grove, including rotated
 * meadow patches and flowers. Undo the instance yaw only. Preserving
 * length keeps each displacement within its original local bounds.
 * A temporarily hidden instance may have zero scale. */
export const windBasis = /* glsl */ `
  vec2 across = instanceMatrix[0].xz;
  across *= inversesqrt(max(dot(across, across), 1e-8));
  mat2 windToLocal = mat2(across.x,-across.y,across.y,across.x);
`;
