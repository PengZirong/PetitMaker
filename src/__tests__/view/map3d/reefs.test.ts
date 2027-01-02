import { expect, it } from 'vitest';
import * as THREE from 'three';
import { reefs } from '../../../view/map3d/atmosphere/reefs';
import { weather } from '../../../view/map3d/atmosphere/weather';
import { SEA_Y } from '../../../view/map3d/geometry/coords';

it('isolates the daylight reef program and keeps its baked RGBA stable across camera changes', () => {
  const day = reefs(169,93,'day'), other = reefs(78,186,'day'), dusk = reefs(169,93,'sunset');
  try {
    const { mesh } = day;
    const depth = mesh.children[0] as typeof mesh;
    const stock = new THREE.MeshBasicMaterial();
    const key = stock.customProgramCacheKey();
    stock.dispose();
    expect(mesh.material.customProgramCacheKey()).not.toBe(key);
    expect(other.mesh.material.customProgramCacheKey()).toBe(mesh.material.customProgramCacheKey());
    for (const mat of [depth.material,dusk.mesh.material]) expect(mat.customProgramCacheKey()).toBe(key);

    const tint = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const rgba = tint.array.slice(), version = tint.version;
    const shader = { ...THREE.ShaderLib.basic, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mesh.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    expect(shader.uniforms.uReefMist!.value).toEqual(new THREE.Color(weather.day.haze));
    const camera = new THREE.PerspectiveCamera(55,16/9);
    for (const sign of [-1,1]) {
      camera.position.set(0,10,sign*40);
      camera.lookAt(0,0,sign*58);
      camera.updateMatrixWorld();
      day.update(camera,22);
      expect(mesh.visible).toBe(true);
      expect(mesh.geometry.getAttribute('color')).toBe(tint);
      expect(tint.version).toBe(version);
      expect(tint.array).toEqual(rgba);
    }
  } finally {
    day.dispose();
    other.dispose();
    dusk.dispose();
  }
});

it('limits the daylight tide to the two shelf rings at both ends of the haze range', () => {
  const layer = reefs(169,140,'day');
  try {
    const { geometry, material } = layer.mesh;
    const pos = geometry.getAttribute('position'), tint = geometry.getAttribute('color');
    const shader = { ...THREE.ShaderLib.basic, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    const mist = shader.uniforms.uReefMist!.value as THREE.Color;
    expect(shader.uniforms.uReefTide!.value).toEqual(new THREE.Color('#559da0'));
    const source = shader.vertexShader.slice(shader.vertexShader.indexOf('float level ='),
      shader.vertexShader.indexOf('#include <logdepthbuf_vertex>'));
    expect(source).toContain('mix(vColor.rgb,uReefTide,wash)');
    expect(source).not.toMatch(/mvPosition|cameraPosition|gl_Position|vColor\.[aw]|texture/);
    const filter = /level > ([.\d]+) && level < ([.\d]+) && vColor.g > ([.\d]+)/.exec(source)!;
    const glint = Number(/step\(([.\d]+),vColor.r\)/.exec(source)![1]);
    // Locate the flat outer ring by elevation alone. The next sixteen
    // vertices form the raised ring. Include all ridge feet and roots in
    // the comparison so a future palette change cannot tint them silently.
    const vertices = Array.from({ length: pos.count }, (_,i) => i);
    const outer = vertices.filter(i => pos.getY(i) === Math.fround(SEA_Y+.014));
    expect(outer).toHaveLength(16*16);
    const inner = outer.map(i => i+16);
    for (const near of [0,1]) {
      const channel = (c: number, haze: number) => c-.78*near*c*Math.max(0,haze-c);
      const selected = vertices.filter(i => {
        const level = pos.getY(i)-SEA_Y;
        return level > Number(filter[1]) && level < Number(filter[2]) &&
          channel(tint.getY(i),mist.g) > Number(filter[3]);
      });
      expect(new Set(selected)).toEqual(new Set([...outer,...inner]));
      expect(selected.filter(i => channel(tint.getX(i),mist.r) >= glint)).toEqual(inner);
    }
  } finally {
    layer.dispose();
  }
});

it('keeps distant reefs beyond both editable axes, facing up and out of picking', () => {
  const layer = reefs(169, 93, 'day');
  const {mesh} = layer;
  const p = mesh.geometry.getAttribute('position');
  for (let i=0;i<p.count;i++) {
    expect(Math.max(Math.abs(p.getX(i))-84.5, Math.abs(p.getZ(i))-46.5)).toBeGreaterThan(8);
  }
  mesh.geometry.computeVertexNormals();
  const normals = mesh.geometry.getAttribute('normal');
  for (let i=0;i<p.count;i++) expect(normals.getY(i)).toBeGreaterThan(0);
  const eye = new THREE.Vector3(p.getX(0), 42, p.getZ(0));
  expect(new THREE.Raycaster(eye,new THREE.Vector3(0,-1,0)).intersectObject(mesh)).toEqual([]);
  expect(mesh.castShadow).toBe(false);
  layer.dispose();
});

it('fades the offshore batch for a map overview or a steep shot and detaches on cleanup', () => {
  const layer = reefs(78, 186, 'snow');
  const scene = new THREE.Scene();
  scene.add(layer.mesh);
  const camera = new THREE.PerspectiveCamera(55,16/9);
  camera.rotation.x = -.49;
  camera.updateMatrixWorld();
  layer.update(camera,22);
  expect(layer.mesh.visible).toBe(true);
  layer.update(camera,60);
  expect(layer.mesh.visible).toBe(false);
  camera.rotation.x = -.93;
  camera.updateMatrixWorld();
  layer.update(camera,22);
  expect(layer.mesh.visible).toBe(false);
  layer.dispose();
  expect(scene.children).toHaveLength(0);
});

it('layers wooded headlands against a paler ridge within the original geometry budget', () => {
  const layer = reefs(168,135,'day');
  const { geometry } = layer.mesh;
  expect(geometry.groups).toHaveLength(0);
  expect(geometry.getIndex()!.count / 3).toBeLessThanOrEqual(4992);
  const pos = geometry.getAttribute('position'), tint = geometry.getAttribute('color');
  const canopy = new Set<number>(), ridge = new Set<number>();
  for (let i=0; i<pos.count; i++) {
    if (pos.getY(i)<1 || Math.abs(pos.getX(i))>84 || pos.getZ(i)>-76) continue;
    if (tint.getY(i)<.30) canopy.add(Math.round(pos.getY(i)*10));
    if (tint.getY(i)>.40 && pos.getZ(i)<-117) ridge.add(Math.round(pos.getY(i)*10));
  }
  expect(canopy.size).toBeGreaterThan(8);
  expect(ridge.size).toBeGreaterThan(4);
  layer.dispose();
});

it('resolves only the closest offshore surface before blending the haze', () => {
  const layer = reefs(168,135,'day');
  const { mesh } = layer;
  const depth = mesh.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
  expect(depth.geometry).toBe(mesh.geometry);
  const tint = mesh.geometry.getAttribute('color');
  expect(tint.itemSize).toBe(4);
  expect(tint.getW(0)).toBe(0);
  expect(tint.getW(19)).toBeGreaterThan(.7);
  expect(tint.getW(38)).toBe(0);
  expect(tint.getW(39)).toBe(1);
  expect(depth.material.vertexColors).toBe(true);
  expect(depth.material.alphaTest).toBeGreaterThan(0);
  expect(depth.material.colorWrite).toBe(false);
  expect(depth.material.depthWrite).toBe(true);
  expect(depth.material.transparent).toBe(true);
  expect(depth.renderOrder).toBeLessThan(mesh.renderOrder);
  let released = 0;
  depth.material.addEventListener('dispose', () => released++);
  layer.dispose();
  expect(released).toBe(1);
});

it('keeps islands and their ridges in one trimmed interval on opposing shore views', () => {
  const layer = reefs(169,140,'day');
  const { mesh } = layer;
  const depth = mesh.children[0] as typeof mesh;
  const index = mesh.geometry.index!;
  expect(index.count/3).toBeLessThan(4500);
  const camera = new THREE.PerspectiveCamera(55,16/9,.5,300);
  const draw = (pass: typeof mesh) => {
    const args: Parameters<typeof pass.onBeforeRender> = [
      {} as THREE.WebGLRenderer, new THREE.Scene(), camera, pass.geometry, pass.material, new THREE.Group(),
    ];
    pass.onBeforeRender(...args);
    const interval = { ...pass.geometry.drawRange };
    pass.onAfterRender(...args);
    expect(pass.geometry.drawRange).toEqual({start:0,count:Infinity});
    return interval;
  };
  for (const sign of [-1,1]) {
    camera.position.set(0,10,sign*40);
    camera.lookAt(0,0,sign*58);
    camera.updateMatrixWorld();
    const range = draw(depth);
    expect(range.count).toBeGreaterThan(0);
    expect(range.count).toBeLessThan(index.count/2);
    expect(draw(mesh)).toEqual(range);
  }
  expect(index.version).toBe(0);
  layer.dispose();
});

it('recovers contrast only on daylight reef colours, leaving the shared depth pass alone', () => {
  const compile = (mat: THREE.Material) => {
    const shader = { ...THREE.ShaderLib.basic, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return shader;
  };
  for (const env of ['day','night','sunset','snow'] as const) {
    const layer = reefs(169,140,env);
    try {
      const { mesh } = layer;
      const depth = mesh.children[0] as typeof mesh;
      const stock = THREE.ShaderLib.basic;
      const shader = compile(mesh.material);
      expect(compile(depth.material).vertexShader).toBe(stock.vertexShader);
      expect(shader.fragmentShader).toBe(stock.fragmentShader);
      if (env !== 'day') {
        expect(shader.vertexShader).toBe(stock.vertexShader);
        continue;
      }
      expect(shader.vertexShader).toMatch(/<color_vertex>[\s\S]*<project_vertex>\s+float nearShore/);
      const extra = shader.vertexShader.slice(shader.vertexShader.indexOf('float nearShore'),
        shader.vertexShader.indexOf(';',shader.vertexShader.indexOf('vColor.rgb -='))+1);
      expect(extra).not.toMatch(/gl_Position|vColor\.[aw]|texture/);
      expect(extra).toContain('max(uReefMist-vColor.rgb,vec3(0.))');
      const range = /smoothstep\(([.\d]+),([.\d]+),length\(mvPosition.xyz\)\)/.exec(extra)!;
      const gain = Number(/vColor.rgb -= ([.\d]+)\*nearShore\*vColor.rgb\*veil/.exec(extra)![1]);
      const mist = shader.uniforms.uReefMist!.value as THREE.Color;
      for (const channel of mist.toArray()) {
        const response = (d: number, c: number) => c - gain *
          (1-THREE.MathUtils.smoothstep(d,Number(range[1]),Number(range[2]))) * c * Math.max(0,channel-c);
        const mid = channel/2;
        expect(response(24,0)).toBe(0);
        expect(response(24,channel)).toBe(channel);
        expect(response(24,1)).toBe(1);
        expect(response(24,mid)).toBeGreaterThan(0);
        expect(response(24,mid)).toBeLessThan(response(60,mid));
        expect(response(60,mid)).toBeLessThan(mid);
        expect(response(96,mid)).toBe(mid);
        // Minimum derivative with respect to the source channel occurs at black.
        expect(1-gain*channel).toBeGreaterThan(0);
      }
    } finally {
      layer.dispose();
    }
  }
});
