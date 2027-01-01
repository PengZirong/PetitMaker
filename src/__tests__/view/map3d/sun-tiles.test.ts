import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { bindSunTiles, SunTiles } from '../../../view/map3d/lighting/sun-tiles';
import { filterSun } from '../../../view/map3d/lighting/solar-penumbra';

function shader(renderer: THREE.WebGLRenderer, preview = true) {
  const shader = { fragmentShader: 'stock', uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  bindSunTiles(shader, renderer, preview);
  return shader;
}

function setup() {
  const prior = new THREE.WebGLRenderTarget(1, 1);
  const draw = vi.fn((_scene: THREE.Scene) => {});
  const target = vi.fn((_target: THREE.WebGLRenderTarget) => {});
  const renderer = {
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
  expect(derived).toMatchObject({ width: 6, height: 4, depthBuffer: false });
  expect(map!.value).toBe(derived.texture);
  expect(map!.value).toMatchObject({ format: THREE.RGBAFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter });
  expect(source.texture.format).toBe(THREE.RGBAFormat);
  const quad = draw.mock.calls[0]![0].children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  expect(quad.material.uniforms.uPacked!.value).toBe(source.texture);
  expect(quad.material.fragmentShader).toContain('unpackRGBAToDepth(texelFetch(uPacked');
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

it('keeps nine original unpacked reads and four independent tile loads', () => {
  const sun = filterSun(THREE.ShaderChunk.shadowmap_pars_fragment);
  expect(sun.match(/texelFetch\(uSunTiles,/g)).toHaveLength(4);
  expect(sun.match(/texelFetch\(shadowMap,/g)).toHaveLength(9);
  expect(sun).toContain('NUM_DIR_LIGHT_SHADOWS == 1 && NUM_SPOT_LIGHT_SHADOWS == 0');
});

it('selects the exact nine depth lanes for all four shadow centre parities', () => {
  const shader = filterSun(THREE.ShaderChunk.shadowmap_pars_fragment);
  const tile = shader.split('if (uTilesReady) {')[1]!.split('} else')[0]!;
  expect(tile).toContain('bvec3 east = bvec3((cell.x & 1) == 1);');
  expect(tile).toContain('bvec3 south = bvec3((cell.y & 1) == 1);');
  expect(tile).not.toMatch(/\?|ivec3 col|ivec3 row/);
  // Number a 4x4 patch in raster order. Read the actual swizzles from
  // the shader so an accidental x/y swap cannot pass a separate CPU copy.
  const taps: Record<string, number[]> = {
    nw:[0,1,4,5], ne:[2,3,6,7], sw:[8,9,12,13], se:[10,11,14,15],
  };
  const unpack = (expr: string) => expr.split(',').flatMap(term => {
    const [key, channels] = term.split('.');
    return [...channels!].map(c => taps[key!]!['xyzw'.indexOf(c)]);
  });
  const rows = [...tile.matchAll(/vec3 r(\d) = mix\(vec3\(([^)]+)\), vec3\(([^)]+)\), east\);/g)];
  const kernel = [...tile.matchAll(/mix\(r(\d),r(\d),south\)/g)];
  expect(rows).toHaveLength(4);
  expect(kernel).toHaveLength(3);
  for (const x of [0,1]) for (const y of [0,1]) {
    const lanes = rows.map((row,i) => {
      expect(row[1]).toBe(String(i));
      return unpack(row[2+x]!);
    });
    expect(kernel.flatMap(row => lanes[Number(row[1+y])])).toEqual(
      [0,1,2,4,5,6,8,9,10].map(i => i+x+4*y));
  }
});

it('covers odd and even tap centres including UV 0 and 1 without reading outside the target', () => {
  for (const n of [1,2,3,8,2048]) {
    const clamp = (p: number) => Math.max(0, Math.min(n-1,p));
    const width = Math.floor(n/2)+2;
    for (let cell=0;cell<=n;cell++) {
      const base = cell >> 1;
      expect(base+1).toBeLessThan(width);
      const taps = [0,1,2,3].map(i => clamp(2*base+i-1));
      expect(taps.slice(cell%2,cell%2+3)).toEqual([-1,0,1].map(i => clamp(cell+i)));
    }
  }
});

it('does not reuse a stale tile when two source sizes share a padded extent', () => {
  const { cache, source, ready, draw } = setup();
  cache.prepare(source);
  source.setSize(9,5);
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
