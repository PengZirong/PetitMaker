import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { bindSunTiles, SunTiles } from '../../../view/map3d/lighting/sun-tiles';
import { filterSun } from '../../../view/map3d/lighting/solar-penumbra';

function shader(renderer: THREE.WebGLRenderer, preview = true) {
  const shader = { fragmentShader: 'stock', uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  bindSunTiles(shader, renderer, preview);
  return shader;
}

function setup(maxTextureSize = 4096) {
  const prior = new THREE.WebGLRenderTarget(1, 1);
  const draw = vi.fn((_scene: THREE.Scene) => {});
  const target = vi.fn((_target: THREE.WebGLRenderTarget) => {});
  const renderer = {
    capabilities: { maxTextureSize },
    shadowMap: { enabled: true, needsUpdate: false, autoUpdate: false, type: THREE.PCFSoftShadowMap },
    getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0,
    getContext: () => ({ FRAMEBUFFER_COMPLETE: 1, checkFramebufferStatus: () => 1, isContextLost: () => false }),
    getRenderTarget: () => prior, setRenderTarget: target, render: draw,
  } as unknown as THREE.WebGLRenderer;
  const cache = new SunTiles(renderer, new THREE.PlaneGeometry(2, 2), new THREE.OrthographicCamera());
  const source = new THREE.WebGLRenderTarget(8, 4);
  const { uSunTiles: map, uTilesReady: ready } = shader(renderer).uniforms;
  return { renderer, cache, draw, prior, target, source, map, ready };
}

it('uses the packed path while editing and decodes once per stable bake, including in-place recasts', () => {
  const { renderer, cache, draw, prior, target, source, map, ready } = setup();
  cache.prepare(null);
  renderer.shadowMap.needsUpdate = true;
  cache.prepare(source);
  expect(draw).not.toHaveBeenCalled();
  expect(ready!.value).toBe(false);
  renderer.shadowMap.needsUpdate = false;
  cache.prepare(source);
  cache.prepare(source);
  expect(draw).toHaveBeenCalledTimes(1);
  expect(target).toHaveBeenLastCalledWith(prior,0,0);
  const derived = target.mock.calls[0]![0];
  expect(derived).toMatchObject({ width: 11, height: 3, depthBuffer: false });
  expect(map!.value).toBe(derived.texture);
  expect(map!.value).toMatchObject({ format: THREE.RGBAFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter });
  expect(source.texture.format).toBe(THREE.RGBAFormat);
  const quad = draw.mock.calls[0]![0].children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  expect(quad.material.uniforms.uPacked!.value).toBe(source.texture);
  const decode = quad.material.fragmentShader;
  expect(decode).toContain('unpackRGBAToDepth(texelFetch(uPacked');
  expect(decode).toContain('clamp(at, ivec2(0), textureSize(uPacked,0)-1)');
  expect(decode).toContain('ivec2 p = ivec2(t.x-1, 2*t.y-1);');
  expect(decode.replace(/\s/g,'')).toContain(
    'vec4(depthAt(p),depthAt(p+ivec2(0,1)),depthAt(p+ivec2(0,2)),depthAt(p+ivec2(0,3)))');
  expect(ready!.value).toBe(true);
  renderer.shadowMap.needsUpdate = true;
  cache.prepare(source);
  expect(ready!.value).toBe(false);
  renderer.shadowMap.needsUpdate = false;
  cache.prepare(source);
  expect(draw).toHaveBeenCalledTimes(2);
  const disposed = vi.fn();
  derived.addEventListener('dispose', disposed);
  cache.rest();
  expect(disposed).toHaveBeenCalledOnce();
  expect(map!.value).toBeNull();
  expect(ready!.value).toBe(false);
  cache.prepare(source);
  expect(draw).toHaveBeenCalledTimes(3);
  cache.dispose();
});

it('isolates exports, keeps Classic shaders intact and clears the registration on disposal', () => {
  const a = setup(), b = setup();
  a.cache.prepare(a.source);
  expect(a.ready!.value).toBe(true);
  expect(b.ready!.value).toBe(false);
  expect(shader(a.renderer).fragmentShader).toContain('#define PETIT_SUN_TILES');
  expect(shader(a.renderer, false).fragmentShader).toBe('stock');
  expect(shader(a.renderer, false).uniforms.uTilesReady).toBe(a.ready);
  a.cache.dispose();
  expect(shader(a.renderer).fragmentShader).toBe('stock');
  expect(shader(b.renderer).uniforms.uTilesReady).toBe(b.ready);
  b.cache.dispose();
});

it('restores the draw target and retries after an interrupted decode', () => {
  const { draw, cache, prior, target, source, ready } = setup();
  draw.mockImplementationOnce(() => { throw new Error('interrupted'); });
  expect(() => cache.prepare(source)).toThrow('interrupted');
  expect(target).toHaveBeenLastCalledWith(prior,0,0);
  expect(ready!.value).toBe(false);
  cache.prepare(source);
  expect(ready!.value).toBe(true);
  cache.dispose();
});

it('keeps nine original unpacked reads and three adjacent column loads', () => {
  const sun = filterSun(THREE.ShaderChunk.shadowmap_pars_fragment);
  expect(sun.match(/texelFetch\(uSunTiles,/g)).toHaveLength(3);
  expect(sun.match(/texelFetch\(shadowMap,/g)).toHaveLength(9);
  expect(sun).toContain('NUM_DIR_LIGHT_SHADOWS == 1 && NUM_SPOT_LIGHT_SHADOWS == 0');
});

it('reassembles the original nine tests in row order for both centre rows', () => {
  const shader = filterSun(THREE.ShaderChunk.shadowmap_pars_fragment);
  const tile = shader.split('if (uTilesReady) {')[1]!.split('} else')[0]!;
  expect(tile).toContain('ivec2 origin = ivec2(cell.x, cell.y >> 1);');
  expect(tile).toContain('bvec3 odd = bvec3((cell.y & 1) == 1);');
  // Read offsets and swizzles from the shader. Number the source patch
  // by row, so transposing the receiver plane or the data fails the test.
  const loads = [...tile.matchAll(/vec4 (\w+) = texelFetch\(uSunTiles,origin(?:\+ivec2\((\d),0\))?,0\);/g)];
  const selects = [...tile.matchAll(/vec3 (\w+) = mix\((\w+)\.(\w+),\2\.(\w+),odd\);/g)];
  const rows = [...tile.matchAll(/dot\(horizontal,step\(reference([^,]*),\s*vec3\(([^)]+)\)\)\)/g)];
  expect(loads).toHaveLength(3);
  expect(selects).toHaveLength(3);
  expect(rows.map(row => row[1])).toEqual([' - dz.y','',' + dz.y']);
  for (const parity of [0,1]) {
    const lanes = new Map<string, number>();
    for (const select of selects) {
      const load = loads.find(item => item[1] === select[2])!;
      const col = Number(load[2] ?? 0);
      [...select[3+parity]!].forEach((channel, i) => {
        lanes.set(select[1]! + '.' + 'xyz'[i], 3 * 'xyzw'.indexOf(channel) + col);
      });
    }
    const order = rows.flatMap(row => row[2]!.split(',').map(key => lanes.get(key)));
    expect(order).toEqual(Array.from({ length: 9 }, (_,i) => 3*parity+i));
  }
});

it('covers all borders and UV 1 on rectangular, odd, even and single-texel maps', () => {
  const { cache, source, target, ready } = setup();
  for (const [w,h] of [[1,1],[2,3],[3,2],[7,12],[8,4],[2047,2048],[2048,2047],[2048,2048]] as const) {
    source.setSize(w,h);
    target.mockClear();
    cache.prepare(source);
    expect(ready!.value).toBe(true);
    const { width, height } = target.mock.calls[0]![0];
    expect([width,height]).toEqual([w+3,Math.floor(h/2)+1]);
    // The two axes are independent. Exhaust both, including the extra
    // centre at uv == 1, without a quadratic loop over 2048² positions.
    const clamp = (p: number) => Math.max(0, Math.min(h-1,p));
    let errors = 0;
    for (let x=0;x<=w;x++) if (x+2 >= width) errors++;
    for (let y=0;y<=h;y++) {
      const group = y >> 1;
      if (group >= height) errors++;
      for (let i=0;i<3;i++) {
        const lane = (y & 1) + i;
        if (lane > 3 || clamp(2*group-1+lane) !== clamp(y-1+i)) errors++;
      }
    }
    expect(errors).toBe(0);
  }
  cache.dispose();
});

it('falls back before allocating an oversized apron, including after a valid bake', () => {
  const { cache, source, target, ready, draw, map } = setup(2048);
  source.setSize(2045,2048);
  cache.prepare(source);
  expect(ready!.value).toBe(true);
  expect(target.mock.calls[0]![0].width).toBe(2048);
  target.mockClear();
  source.setSize(2048,2048);
  cache.prepare(source);
  expect(ready!.value).toBe(false);
  expect(map!.value).toBeNull();
  expect(target).not.toHaveBeenCalled();
  expect(draw).toHaveBeenCalledOnce();
  source.setSize(2045,2048);
  cache.prepare(source);
  expect(draw).toHaveBeenCalledTimes(2);
  expect(ready!.value).toBe(true);
  cache.dispose();
});

it('does not reuse a stale tile when two source sizes share a padded extent', () => {
  const { cache, source, ready, draw } = setup();
  cache.prepare(source);
  source.setSize(8,5);
  cache.prepare(source);
  expect(draw).toHaveBeenCalledTimes(2);
  expect(ready!.value).toBe(true);
  cache.dispose();
});

it('invalidates at recast time and uses original samples for large or unsupported targets', () => {
  const { cache, source, ready, draw } = setup();
  cache.prepare(source);
  cache.invalidate();
  expect(ready!.value).toBe(false);
  source.setSize(4096,4096);
  cache.prepare(source);
  source.setSize(128,128);
  source.texture.type = THREE.HalfFloatType;
  cache.prepare(source);
  expect(draw).toHaveBeenCalledOnce();
  expect(ready!.value).toBe(false);
  cache.dispose();
});

it('stops retrying an incomplete float attachment and releases it before the next stable frame', () => {
  const { renderer, cache, prior, target, source, ready, draw, map } = setup();
  const gl = renderer.getContext();
  const status = vi.fn((): number => 2);
  vi.spyOn(renderer, 'getContext').mockReturnValue({ ...gl, checkFramebufferStatus: status });
  cache.prepare(source);
  expect(target).toHaveBeenLastCalledWith(prior,0,0);
  expect(ready!.value).toBe(false);
  expect(map!.value).toBeNull();
  cache.invalidate();
  cache.prepare(source);
  expect(status).toHaveBeenCalledOnce();
  expect(draw).not.toHaveBeenCalled();
  source.setSize(32,32);
  cache.prepare(source);
  expect(status).toHaveBeenCalledTimes(2);
  cache.rest();
  status.mockReturnValue(gl.FRAMEBUFFER_COMPLETE);
  cache.prepare(source);
  expect(ready!.value).toBe(true);
  expect(draw).toHaveBeenCalledOnce();
  cache.dispose();
});
