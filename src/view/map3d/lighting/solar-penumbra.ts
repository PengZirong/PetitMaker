/** Quadratic B-spline reconstruction. In each dimension the weights add to
 * one and the outer weight reaches zero exactly at the next texel centre.
 * Nine comparisons replace the 16-tap soft shadow path in sunlight only.
 * A shared chunk guard preserves Three's stock branch on Classic materials. */
const quadratic = /* glsl */ `
  vec2 scaled = shadowCoord.xy * shadowMapSize;
  vec2 unit = 1. / shadowMapSize;
  vec2 center = (floor(scaled) + .5) * unit;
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
  shadow = 0.;
  for (int row = 0; row < 3; row++) {
    vec2 uv = center + vec2(0.,float(row-1)*unit.y);
    float depthAtRow = refDepth + float(row-1)*dz.y;
    shadow += vertical[row] * dot(horizontal, vec3(
      texture2DCompare(shadowMap, uv - vec2(unit.x,0.), depthAtRow-dz.x),
      texture2DCompare(shadowMap, uv, depthAtRow),
      texture2DCompare(shadowMap, uv + vec2(unit.x,0.), depthAtRow+dz.x)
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
