/** Quadratic B-spline reconstruction. In each dimension the weights add to
 * one and the outer weight reaches zero exactly at the next texel centre.
 * Nine comparisons replace the 16-tap soft shadow path in sunlight only.
 * A shared chunk guard preserves Three's stock branch on Classic materials. */
const quadratic = /* glsl */ `
  vec2 scaled = shadowCoord.xy * shadowMapSize;
  ivec2 cell = ivec2(floor(scaled));
  vec2 offset = fract(scaled);
  vec2 first = .5 * (1.-offset) * (1.-offset);
  vec2 last = .5 * offset * offset;
  vec2 mid = 1. - first - last;
  vec3 horizontal = vec3(first.x, mid.x, last.x);
  vec3 vertical = vec3(first.y, mid.y, last.y);
  // Project the receiving plane onto each texel. At grazing incidence a
  // single reference depth paints alternating bands down straight walls.
  // Limit extrapolation on silhouettes where the footprint collapses.
  vec3 rx = dFdx(vec3(scaled,shadowCoord.z));
  vec3 ry = dFdy(vec3(scaled,shadowCoord.z));
  vec3 plane = cross(rx,ry);
  vec2 dz = -plane.xy * sign(plane.z) / max(abs(plane.z),1.e-8);
  dz = clamp(dz,vec2(-.0024),vec2(.0024));
  float refDepth = shadowCoord.z + dot(dz,.5 - offset);
  vec3 reference = refDepth + vec3(-dz.x,0.,dz.x);
  #if defined(PETIT_SUN_TILES) && NUM_DIR_LIGHT_SHADOWS == 1 && NUM_SPOT_LIGHT_SHADOWS == 0
  if (uTilesReady) {
    // In padded coordinates the desired 3x3 starts at cell. A single
    // 2x2 tile fetch footprint always covers these three rows and columns.
    ivec2 origin = cell >> 1;
    vec4 nw = texelFetch(uSunTiles,origin,0);
    vec4 ne = texelFetch(uSunTiles,origin+ivec2(1,0),0);
    vec4 sw = texelFetch(uSunTiles,origin+ivec2(0,1),0);
    vec4 se = texelFetch(uSunTiles,origin+ivec2(1,1),0);
    // Adjacent fragments frequently have opposite parity. Select the
    // exact depth lanes with Boolean mix. This lets the compiler
    // lower each parity choice directly to a vector select.
    bvec3 east = bvec3((cell.x & 1) == 1);
    bvec3 south = bvec3((cell.y & 1) == 1);
    vec3 r0 = mix(vec3(nw.xy,ne.x), vec3(nw.y,ne.xy), east);
    vec3 r1 = mix(vec3(nw.zw,ne.z), vec3(nw.w,ne.zw), east);
    vec3 r2 = mix(vec3(sw.xy,se.x), vec3(sw.y,se.xy), east);
    vec3 r3 = mix(vec3(sw.zw,se.z), vec3(sw.w,se.zw), east);
    // Preserve all nine receiver-plane tests and their evaluation order.
    shadow = dot(vertical,vec3(
      dot(horizontal,step(reference - dz.y, mix(r0,r1,south))),
      dot(horizontal,step(reference,        mix(r1,r2,south))),
      dot(horizontal,step(reference + dz.y, mix(r2,r3,south)))
    ));
  } else
  #endif
  {
    // The packed map needs explicit clamping. The tile path above
    // already has a padded border, including at UV 1.
    ivec3 col = clamp(cell.x + ivec3(-1,0,1),0,int(shadowMapSize.x)-1);
    ivec3 row = clamp(cell.y + ivec3(-1,0,1),0,int(shadowMapSize.y)-1);
    // Static offsets keep the nine reads independent. No implicit LOD or
    // normalisation of integer texel centres in a divergent shadow branch.
    shadow = dot(vertical,vec3(
      ${['x', 'y', 'z'].map((axis, i) => `dot(horizontal, step(reference ${['- dz.y', '', '+ dz.y'][i]},vec3(
        unpackRGBAToDepth(texelFetch(shadowMap,ivec2(col.x,row.${axis}),0)),
        unpackRGBAToDepth(texelFetch(shadowMap,ivec2(col.y,row.${axis}),0)),
        unpackRGBAToDepth(texelFetch(shadowMap,ivec2(col.z,row.${axis}),0))
      )))`).join(',\n    ')}
    ));
  }
`;

export function filterSun(chunk: string): string {
  const marker = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )';
  const branch = chunk.indexOf(marker);
  if (branch < 0 || chunk.includes('PETIT_SUN_FILTER')) return chunk;
  const start = branch + marker.length;
  const end = chunk.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', start);
  if (end < 0) return chunk;
  return chunk.slice(0, start) + '\n#ifdef HQ_SUN // PETIT_SUN_FILTER\n' + quadratic
    + '\n#else\n' + chunk.slice(start,end) + '\n#endif\n' + chunk.slice(end);
}
