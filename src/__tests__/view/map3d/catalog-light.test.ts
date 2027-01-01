import * as THREE from 'three';
import { expect, it } from 'vitest';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { weather } from '../../../view/map3d/atmosphere/weather';
import { CatalogLighting } from '../../../view/map3d/assets/catalog-light';
import { addProximityFade, createProximityFade, solidSphereMaterial } from '../../../view/map3d/draw/proximity-fade';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';
import { daylightReturn } from '../../../view/map3d/lighting/daylight-return';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';

const ids = ['facility-station','decoration-sprouting-star-large-planter',
  'decoration-stone-garden-mossy-rock','decoration-moonlit-crane-plum-pavilion',
  'furniture-park-bench','greenery-colorful-daisy-box','furniture-daisy-flower-stand',
  'furniture-bazaar-stall','furniture-food-stall'];

function compile(mat: THREE.Material) {
  const shader = { ...THREE.ShaderLib.lambert,uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  mat.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  return shader;
}

it('lights only catalog surfaces and preserves the stock fade, shader hooks, and depth rank', () => {
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const fade = createProximityFade(), time = {value:2};
  addProximityFade(source,fade);
  const reset = previewMaterial(source,'object',time);
  const stock = compile(source);
  const pool = new CatalogLighting();
  const keys = new Set<string>();
  for (const id of ids) {
    const name = 'm:'+id;
    const mat = pool.material(name,source) as THREE.Material;
    expect(mat).not.toBe(source);
    expect(mat).toBe(pool.material(name,source));
    const shader = compile(mat);
    keys.add(mat.customProgramCacheKey());
    expect(shader.uniforms.uSkyTime).toBe(time);
    expect(shader.uniforms.uFadeMode).toBe(fade.uniforms.uFadeMode);
    expect(shader.vertexShader).toContain('vCatalogLocal = position;');
    const reflected = id.endsWith('-planter') || id.endsWith('-rock');
    const flowers = id === 'greenery-colorful-daisy-box';
    expect((mat as THREE.MeshLambertMaterial).flatShading).toBe(source.flatShading);
    expect(mat.side).toBe(source.side);
    expect(source.flatShading).toBe(true);
    const helper = shader.vertexShader.match(/vCatalogLocal = position;\n(\{[\s\S]*?\n\})/u)?.[1] ?? '';
    expect(Boolean(helper)).toBe(reflected || flowers);
    if (reflected) {
      expect(helper).toContain('vCatalogReturn = normalize(normalMatrix*axis)');
      expect(helper).not.toMatch(/(transformed|objectNormal|vNormal|vColor|\b(?:normal|position|color)\s*[*+\-/]?=)/);
    }
    if (flowers) {
      expect(helper).toContain('gl_VertexID');
      expect(helper).not.toMatch(/transformed|vColor|color|position|objectNormal/);
    }
    expect(shader.vertexShader.replace('varying vec3 vCatalogLocal;\n','')
      .replace('centroid varying vec3 vCatalogReturn;\n','')
      .replace('varying float vDaisyReturn;\nuniform float uDaisyFirst;\n','').replace(helper ? '\n'+helper : '','')
      .replace('\nvCatalogLocal = position;','')).toBe(stock.vertexShader);
    expect(shader.fragmentShader.includes(daylightReturn)).toBe(id==='furniture-food-stall');
    expect(shader.fragmentShader.includes('#define HQ_PIER')).toBe(id==='facility-station');
    expect(shader.fragmentShader.includes('#define HQ_RIGID_SUN')).toBe([
      'facility-station','furniture-park-bench','decoration-moonlit-crane-plum-pavilion',
    ].includes(id));
    expect(stock.fragmentShader).not.toContain('#define HQ_RIGID_SUN');
    const light = shader.fragmentShader.split('vec3 p = vCatalogLocal;')[1]!.split('#include <opaque_fragment>')[0]!;
    expect(light).toContain('outgoingLight *=');
    expect(light).not.toMatch(/(diffuseColor(\.\w+)?\s*[*+\-/]?=|texture2D|discard|vColor)/);
    expect(shader.fragmentShader).toContain('#define HQ_SUN');
    expect(shader.fragmentShader.includes('float chassis =')).toBe(id==='facility-station');
    expect(shader.fragmentShader.includes('float arch =')).toBe(id==='decoration-sprouting-star-large-planter');
    expect(pool.material(name+':2',source)).toBe(source);
  }
  expect(keys.size).toBe(ids.length);
  expect(compile(source).fragmentShader).toBe(stock.fragmentShader);
  const print = source.clone();
  print.map = new THREE.Texture();
  expect(pool.material('m:facility-station',print)).toBe(print);
  expect(pool.material('m:furniture-food-stall',print)).toBe(print);
  print.map.dispose();
  print.dispose();
  pool.dispose();
  reset();
  source.dispose();
});

it('shades six separate pavilion feet, leaving the gaps open to the sky', async () => {
  const id = 'decoration-moonlit-crane-plum-pavilion';
  await loadModels([id]);
  const {parts} = getSpec(id)!;
  const feet = parts.filter(p=>p.shape==='cylinder' && p.pos[1]===.1417);
  expect(feet).toHaveLength(6);
  const distance = (x:number,z:number) => {
    const [px,pz] = Math.abs(z)<.57735*Math.abs(x) ? [1.2767,0] as const : [.6383,1.1057] as const;
    return Math.hypot(Math.abs(x)-px,Math.abs(z)-pz);
  };
  for (const {pos:[x,,z]} of feet) {
    expect(distance(x,z)).toBeLessThan(.001);
    // Half a sector away, the old radial shadow still darkened the
    // landing, even though the nearest footing was over .6 units away.
    expect(distance(.866025*x-.5*z,.5*x+.866025*z)).toBeGreaterThan(.33+.27);
    const post = parts.find(p=>p.pos[0]===x && p.pos[2]===z && p.pos[1]===.4083);
    expect(post?.size[1]).toBe(1.8);
  }
  const pool = new CatalogLighting();
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const shader = compile(pool.material('m:'+id,source) as THREE.Material);
  expect(shader.fragmentShader).toContain('vec2(1.2767,0.) : vec2(.6383,1.1057)');
  expect(shader.fragmentShader).toContain('length(q-post)');
  expect(shader.fragmentShader).not.toContain('abs(length(p.xz)-1.28)');
  pool.dispose();
  source.dispose();
});

it('limits the planter and rock sky return to reflections after the original Lambert and shadow paths', () => {
  for (const flatShading of [true, false]) for (const side of [THREE.DoubleSide, THREE.FrontSide, THREE.BackSide] as const) {
    const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading,side});
    addProximityFade(source, createProximityFade());
    const reset = previewMaterial(source,'object',{value:2});
    const stock = compile(source), pool = new CatalogLighting();
    for (const id of ['decoration-sprouting-star-large-planter','decoration-stone-garden-mossy-rock']) {
      const mat = pool.material('m:'+id,source) as THREE.MeshLambertMaterial;
      const {vertexShader, fragmentShader} = compile(mat);
      expect(mat.flatShading).toBe(flatShading);
      expect(mat.side).toBe(side);
      expect(mat.shadowSide).toBe(source.shadowSide);
      expect(mat.defines).toEqual(source.defines);
      expect(vertexShader+fragmentShader).not.toMatch(/#(?:undef|define)\s+(?:FLAT_SHADED|DOUBLE_SIDED|FLIP_SIDED)/);
      const before = fragmentShader.split(/\{\s+vec3 p = vCatalogLocal;/)[0]!
        .replace('varying vec3 vCatalogLocal;\n','').replace('centroid varying vec3 vCatalogReturn;\n','');
      expect(before.trimEnd()).toBe(stock.fragmentShader.split('#include <opaque_fragment>')[0]!.trimEnd());
      const reflection = fragmentShader.split('vec3 p = vCatalogLocal;')[1]!;
      expect(reflection).toContain('normalize(vCatalogReturn)*faceDirection');
      expect(reflection).toContain('if (aa < .029)');
      expect(reflection).not.toMatch(/\bnormal\s*[*+\-/]?=|\bdirectLight\b|\bdirectDiffuse\b|outgoingLight \*= [^;]*(?:skyAxis|skyUp|edgeReturn)/);
      if (id.endsWith('-rock')) {
        expect(reflection).toContain('reflectedLight.indirectDiffuse*(.37*skyUp+.25*edgeReturn)');
      } else {
        expect(reflection).toContain('dot(skyAxis,normalize(ray+sky))');
      }
    }
    pool.dispose();
    reset();
    source.dispose();
  }
});

it('keeps the catalog buffers and picker on the actual models when lighting changes', async () => {
  await loadModels(ids);
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
  const groups = new Map(ids.map(id=>{
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    const mesh = new THREE.InstancedMesh(geo,source,1);
    mesh.name = key;
    return [key,{mesh,geo,pick:mesh.raycast,isModel:true,capacity:1,instances:[],boundsStale:false}];
  }));
  const color = [...groups.values()].map(g=>g.geo.getAttribute('color').array.slice());
  const normals = [...groups.values()].map(g=>g.geo.getAttribute('normal').array.slice());
  let disposed = 0;
  layer.update(groups,12);
  const near = [...groups.values()].map(({mesh,geo,pick})=>{
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).not.toBe(source);
    expect(mesh.raycast).toBe(pick);
    mesh.material.addEventListener('dispose',()=>{ disposed++; });
    return mesh.material;
  });
  layer.update(groups,100);
  for (const {mesh} of groups.values()) expect(mesh.material).toBe(source);
  layer.update(groups,38);
  expect([...groups.values()].every(({mesh},i)=>mesh.material===near[i])).toBe(true);
  layer.dispose();
  expect(disposed).toBe(ids.length);
  for (const [i,{mesh,geo,pick}] of [...groups.values()].entries()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.geometry.getAttribute('color').array).toEqual(color[i]);
    expect(mesh.geometry.getAttribute('normal').array).toEqual(normals[i]);
    expect(mesh.material).toBe(source);
    expect(mesh.raycast).toBe(pick);
    mesh.dispose();
  }
  source.dispose();
});


it('restricts the daisy relief to the eight original flower heads in the full basket', async () => {
  const id = 'greenery-colorful-daisy-box', key = 'm:'+id;
  await loadModels([id]);
  const parts = getSpec(id)!.parts, geo = groupModelGeometry(key,'full')!;
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const pool = new CatalogLighting();
  const material = pool.material(key,source) as THREE.Material;
  const shader = compile(material);
  const first = shader.uniforms.uDaisyFirst!;
  const group = new THREE.Group();
  const bind = (geometry: THREE.BufferGeometry) => material.onBeforeRender(
    {} as THREE.WebGLRenderer,new THREE.Scene(),new THREE.PerspectiveCamera(),geometry,group,group);
  expect(first.value).toBe(-1);
  bind(geo);
  const start = first.value as number;
  const colors = geo.getAttribute('color');
  expect(start).toBeGreaterThan(0);
  const check = (offset:number,part:number) => {
    const actual = new THREE.Color().fromBufferAttribute(colors,offset);
    const expected = new THREE.Color(parts[part]!.color);
    expect(actual.toArray()).toEqual(expected.toArray().map(Math.fround));
  };
  for (let head=0;head<8;head++) {
    const stem = start+780*head, part = 37+head*12;
    check(stem,part);
    for (let petal=0;petal<10;petal++) {
      check(stem+60+48*petal,part+1+petal);
      check(stem+60+48*petal+47,part+1+petal);
    }
    check(stem+540,part+11);
    check(stem+779,part+11);
  }
  check(start+6240,133);
  expect(start+6240+4*48).toBe(colors.count);
  bind(groupModelGeometry(key,'lite')!);
  expect(first.value).toBe(-1);
  bind(geo);
  expect(first.value).toBe(start);
  const indexed = geo.clone().setIndex([0,1,2]);
  bind(indexed);
  expect(first.value).toBe(-1);
  indexed.dispose();
  pool.dispose();
  source.dispose();
});

it('rejects corrupt depth and light together only on the HQ daisy box, with or without proximity fade', () => {
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const fade = createProximityFade();
  addProximityFade(source,fade);
  const classic = compile(source);
  const restore = previewMaterial(source,'object',{value:2});
  const pool = new CatalogLighting();
  const basket = pool.material('m:greenery-colorful-daisy-box',source) as THREE.Material;
  const solid = solidSphereMaterial(source,basket,fade)!;
  const output = (mat: THREE.Material) => compile(mat).fragmentShader
    .split('#include <opaque_fragment>')[1]!.split('#include <tonemapping_fragment>')[0]!.trim();
  const guard = output(basket);
  expect(guard).toBe(output(solid));
  expect(guard.replace(/\s+/g,' ')).toBe('#ifdef HQ_SUN if (!(gl_FragCoord.z >= 0. && gl_FragCoord.z <= 1.)) { ' +
    'if (any(isnan(outgoingLight)) || any(isinf(outgoingLight)) || any(lessThan(outgoingLight,vec3(-1.)))) discard; } #endif');
  expect(compile(solid).fragmentShader).toContain('#define HQ_SUN');
  expect(compile(solid).fragmentShader).not.toContain('fadeDither');
  expect(output(source)).toBe('');
  for (const id of ids.filter(id=>id!=='greenery-colorful-daisy-box')) {
    expect(output(pool.material('m:'+id,source) as THREE.Material),id).toBe('');
  }
  solid.dispose();
  pool.dispose();
  restore();
  expect(compile(source).fragmentShader).toBe(classic.fragmentShader);
  expect(compile(source).vertexShader).toBe(classic.vertexShader);
  source.dispose();
});

it('matches the seven food stall lines without imprinting them on the bazaar sign', async () => {
  const food = 'furniture-food-stall', bazaar = 'furniture-bazaar-stall';
  await loadModels([food,bazaar]);
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const pool = new CatalogLighting();
  const lines = getSpec(food)!.parts[19]!;
  const xs = [...new Set(lines.mesh!.vertices.map(v=>v[0]*lines.size[0]+lines.pos[0]))].sort((a,b)=>a-b);
  expect(xs).toHaveLength(14);
  for (let i=0;i<7;i++) {
    expect((xs[i*2]!+xs[i*2+1]!)/2).toBeCloseTo((i-3)*.20834,4);
    expect((xs[i*2+1]!-xs[i*2]!)/2).toBeCloseTo(.0083,4);
  }
  for (const id of [food,bazaar]) {
    const shader = compile(pool.material('m:'+id,source) as THREE.Material);
    // The repeated pitch would place two more seams at the cabinet
    // corners. Verify both clipped ends against the actual line mesh.
    const pitch = shader.fragmentShader.match(/p\.x-clamp\(([.0-9]+)\*floor\(.+?\),(-[.0-9]+),([.0-9]+)\)/);
    if (id===food) {
      expect(pitch).not.toBeNull();
      const spacing = Number(pitch![1]), lo = Number(pitch![2]), hi = Number(pitch![3]);
      const nearest = (x:number) => THREE.MathUtils.clamp(spacing*Math.floor(x/spacing+.5),lo,hi);
      const halfWidth = getSpec(food)!.parts[0]!.size[0]/2;
      for (const sign of [-1,1]) {
        const end = sign*halfWidth;
        const last = sign*(xs[12]!+xs[13]!)/2;
        expect(nearest(end)).toBeCloseTo(last,4);
        expect(nearest(end-.1*sign)).toBeCloseTo(last,4);
      }
      for (const x of xs) expect(Math.abs(nearest(x)-x)).toBeCloseTo(.0083,4);
    } else {
      expect(pitch).toBeNull();
      expect(shader.fragmentShader).not.toContain('distanceToLine');
    }
    expect(shader.fragmentShader).toContain('float bevel =');
    expect(shader.fragmentShader).not.toContain('vDaisyReturn');
    const top = getSpec(id)!.parts[id===food ? 1 : 2]!;
    expect(top.pos[1]).toBe(.75);
    expect(top.size[0]/2).toBe(id===food ? .85 : .95);
    expect(top.size[2]/2).toBeCloseTo(id===food ? .46665 : .41665,5);
  }
  pool.dispose();
  source.dispose();
});

it('keeps the twelve original house assemblies and reads each calibrated porch and roof', async () => {
  // First pane, threshold, number of petal shingles, optional lamp.
  const homes: [string,number,number,number,number?][] = [
    ['myhouse',20,26,62,30],['pine-cabin',11,17,35],['peach-cabin',104,112,70],
    ['bamboo-cabin',104,110,70],['starbay-cabin',104,112,70],
    ['forest-cabin',134,107,0],['orchard-cabin',135,107,0],
    ['boat-cabin',64,60,23],['plush-cabin',93,90,23],['sunset-cabin',65,63,23],
    ['wave-cabin',123,130,92,136],['fluorite-cabin',95,92,0],
  ];
  await loadModels(homes.map(([name])=>'building-'+name));
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const fade = createProximityFade(), time = {value:1};
  addProximityFade(source,fade);
  const reset = previewMaterial(source,'object',time);
  const pool = new CatalogLighting(), programs = new Set<string>();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), group = new THREE.Group();
  const other = new THREE.BoxGeometry();
  for (const [name,paneIndex,stepIndex,leaves,lamp] of homes) {
    const id = 'building-'+name, key = 'm:'+id;
    const model = getSpec(id)!, geo = groupModelGeometry(key,'full')!;
    const position = geo.getAttribute('position'), colors = geo.getAttribute('color');
    const shaderMaterial = pool.material(key,source) as THREE.MeshLambertMaterial;
    expect(shaderMaterial).not.toBe(source);
    expect(shaderMaterial.color).toEqual(source.color);
    expect(shaderMaterial.flatShading).toBe(source.flatShading);
    const shader = compile(shaderMaterial), u = shader.uniforms;
    programs.add(shaderMaterial.customProgramCacheKey());
    const bind = (geometry: THREE.BufferGeometry) => shaderMaterial.onBeforeRender(
      {} as THREE.WebGLRenderer,scene,camera,geometry,group,group);
    bind(geo);
    expect(u.uHomeFull!.value,id).toBe(true);
    expect(u.uSkyTime).toBe(time);
    expect(u.uFadeMode).toBe(fade.uniforms.uFadeMode);
    const scale = (u.uHomeShell!.value as THREE.Vector4).w;
    const face = u.uFrontWall!.value as THREE.Vector3;
    const wallZ = (u.uHomeShell!.value as THREE.Vector4).y;
    if (['myhouse','wave-cabin','fluorite-cabin'].includes(name)) {
      expect(face.lengthSq(),id).toBe(0);
    } else {
      const normal = geo.getAttribute('normal');
      let front = 0, otherFaces = 0, top = 0;
      for (let i=face.x; i<face.y; i+=3) {
        let selected = 0;
        for (let j=i; j<i+3; j++) {
          if (Math.abs(normal.getZ(j))>.99 && Math.abs(position.getZ(j)*scale-wallZ)<.002) {
            selected++;
            top = Math.max(top,position.getY(j)*scale);
          }
        }
        // No triangle may interpolate a surface code across a corner.
        if (selected===0) otherFaces++;
        else {
          expect(selected,id).toBe(3);
          front++;
        }
      }
      expect(front,id).toBeGreaterThan(2);
      expect(otherFaces,id).toBeGreaterThan(2);
      expect(top,id).toBeCloseTo(face.z,3);
      expect(top,id).toBeGreaterThan((u.uHomeShell!.value as THREE.Vector4).z);
    }
    expect(geo.boundingBox!.min.y).toBeCloseTo(0,4);
    expect(geo.boundingBox!.max.y*scale).toBeCloseTo(model.heightInLayers!,3);
    const step = model.parts[stepIndex]!;
    expect(u.uHomeStep!.value).toEqual(new THREE.Vector4(step.pos[2],step.size[0]/2,step.size[2]/2,step.size[1]));
    expect((u.uHomePanes!.value as THREE.Color[])[0]).toEqual(new THREE.Color(model.parts[paneIndex]!.color));
    const rectangles = u.uPaneRects!.value as THREE.Vector4[];
    const starts = u.uPaneStarts!.value as number[];
    expect(starts).toEqual([...starts].sort((a,b)=>a-b));
    const panes = model.parts.filter(part=>part.pos[1]<2.2 &&
      (u.uHomePanes!.value as THREE.Color[]).some(c=>c.equals(new THREE.Color(part.color))));
    expect(starts.filter(i=>i<position.count),id).toHaveLength(panes.length);
    panes.forEach((part,i)=>{
      const rect = rectangles[i]!;
      const first = starts[i]!;
      const paneX = rect.z<0 ? position.getZ(first) : position.getX(first);
      expect(Math.abs((paneX*scale-rect.x)*rect.z),id).toBeLessThan(1.01);
      expect(Math.abs((position.getY(first)*scale-rect.y)*rect.w),id).toBeLessThan(1.01);
      expect(rect.z<0).toBe(Math.abs(part.rotY??0)===90);
      expect(Math.abs(rect.z)*part.size[0]).toBeCloseTo(2);
      expect(rect.w*(part.shape==='cylinder' ? part.size[2] : part.size[1])).toBeCloseTo(2);
    });
    const fixture = lamp===undefined ? undefined : model.parts[lamp]!;
    expect(u.uHomeLamp!.value,id).toEqual(fixture
      ? new THREE.Vector3(fixture.pos[0],fixture.pos[1]+fixture.size[1]/2,fixture.pos[2])
      : new THREE.Vector3());
    const port = u.uHomePort!.value as THREE.Vector3;
    if (name==='pine-cabin') {
      const trim = model.parts[10]!;
      expect(port).toEqual(new THREE.Vector3(trim.pos[0],trim.pos[1]+trim.size[1]/2,trim.size[0]/2));
    } else expect(port.lengthSq()).toBe(0);
    const door = u.uDoorFaces!.value as THREE.Vector4;
    expect(door.x).toBeGreaterThanOrEqual(0);
    expect(door.y).toBeGreaterThan(door.x);
    expect(door.y).toBeLessThanOrEqual(position.count);
    const frame = u.uFrameFaces!.value as THREE.Vector4;
    // The arch is a separate part surrounding the door, never a shared
    // wall paint. Validate the actual merged, calibrated vertex range.
    expect(frame.x%3).toBe(0);
    expect(frame.y).toBeLessThanOrEqual(door.x);
    const bounds = new THREE.Box3();
    for (let i=frame.x; i<frame.y; i++) {
      bounds.expandByPoint(new THREE.Vector3().fromBufferAttribute(position,i).multiplyScalar(scale));
    }
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.x,id).toBeCloseTo(2*frame.z,2);
    expect(size.y,id).toBeCloseTo(frame.w,2);
    expect(frame.z).toBeGreaterThan((u.uHomeDoor!.value as THREE.Vector4).z);
    expect(bounds.max.z,id).toBeLessThan(0);
    // Both the six- and eight-segment arches have two nested outlines.
    // Check the calibrated corners on both sides of the spring line.
    const leaf = u.uHomeDoor!.value as THREE.Vector4;
    const edges = new Set<string>();
    let minWidth = Infinity, maxError = 0;
    for (let i=frame.x; i<frame.y; i++) {
      const h = position.getY(i)*scale-(frame.w-frame.z);
      const radius = Math.hypot(position.getX(i)*scale-leaf.x,Math.max(0,h));
      const inner = radius<.5*(leaf.z+frame.z);
      if (inner) minWidth = Math.min(minWidth,frame.z-radius);
      else maxError = Math.max(maxError,Math.abs(frame.z-radius));
      edges.add(String(inner)+':'+(h>.1 ? 'arch' : 'leg'));
    }
    expect(edges.size,id).toBe(4);
    expect(minWidth,id).toBeGreaterThan(.12);
    expect(maxError,id).toBeLessThan(.004);
    // The leaf sits behind the surround. Check its own front plane
    // and arch rather than assuming the outer frame's larger radius.
    let plane = Infinity, error = 0;
    for (let i=door.x; i<door.y; i++) {
      const x = position.getX(i)*scale-leaf.x;
      const y = position.getY(i)*scale;
      plane = Math.min(plane,position.getZ(i)*scale);
      // A triangle fan has a centre point inside each panel.
      if (Math.abs(x)<.001 && y<leaf.w-.001) continue;
      const radius = Math.hypot(x,Math.max(0,(y-leaf.w)*door.w+leaf.z));
      error = Math.max(error,Math.abs(radius-leaf.z));
    }
    expect(error,id).toBeLessThan(.004);
    expect(door.z,id).toBeCloseTo(plane-bounds.min.z,3);
    expect(door.z,id).toBeGreaterThan(0);
    const caps = u.uCapFaces!.value as THREE.Vector4;
    const porch = u.uLampFaces!.value as THREE.Vector4;
    expect(porch.w>0,id).toBe(lamp!==undefined);
    if (fixture) {
      // The two porticoes occupy different ranges of the merged mesh.
      const [start,end] = name==='myhouse' ? [porch.x,porch.y] : [porch.z,porch.w];
      expect(start,id).toBeLessThanOrEqual(frame.x);
      expect(end,id).toBeGreaterThanOrEqual(door.y);
    }
    expect(caps.w>0,id).toBe(leaves===23);
    for (const part of [caps,porch]) {
      const limits = part.toArray();
      expect(limits).toEqual([...limits].sort((a,b)=>a-b));
      for (const limit of limits) {
        expect(limit%3).toBe(0);
        expect(limit).toBeLessThanOrEqual(position.count);
      }
    }
    const bands = (u.uHomeBands!.value as THREE.Vector3[]).filter(b=>b.y>b.x);
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.reduce((sum,b)=>sum+b.z*(b.y-b.x)/48,0)).toBe(leaves);
    const rows = u.uTileCourses!.value as THREE.Vector4[];
    if (leaves) {
      expect(rows.every(row=>row.x===0 && row.y===0)).toBe(true);
    } else {
      // Check every rigid course against the merged vertices. The
      // mirrored pitch has fewer tiles where it meets the chimney.
      const round = name==='fluorite-cabin';
      let start = bands[0]!.x;
      const slopes: ('x'|'y')[] = round ? ['x'] : ['x','y'];
      for (const axis of slopes) {
        for (const row of rows) {
          const end = row[axis];
          expect(end%3).toBe(0);
          expect(end).toBeGreaterThan(start);
          let lo = Infinity, hi = -Infinity;
          for (let i=start; i<end; i++) {
            const y = (position.getY(i)*scale-row.z)*row.w;
            lo = Math.min(lo,y);
            hi = Math.max(hi,y);
          }
          expect(lo,id).toBeCloseTo(0,2);
          expect(hi,id).toBeCloseTo(1,2);
          start = end;
        }
      }
      const trim = round ? 0 : model.parts.slice(76,80).reduce((n,p)=>n+3*p.mesh!.triangles.length,0);
      expect(start+trim,id).toBe(bands[0]!.y);
      expect(rows[5]!.y).toBe(start);
    }
    expect(shader.vertexShader).toContain('id<uTileCourses[5].y');
    expect(shader.fragmentShader).not.toContain('uTileCourses');
    for (const {x,y} of bands) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(position.count);
    }
    const light = shader.fragmentShader.split('vec3 p = vCatalogLocal;')[1]!.split('#include <opaque_fragment>')[0]!;
    expect(shader.fragmentShader,id).toContain('#define HQ_RIGID_SUN');
    expect(light.trimEnd().endsWith(daylightReturn.trimEnd()),id).toBe(true);
    expect(light).not.toMatch(/diffuseColor(\.\w+)?\s*[*+\-/]?=|texture2D|discard|vColor|outgoingLight\s*=/);
    const roof = shader.vertexShader.split('vCatalogLocal = position;')[1]!.split('#include <morphtarget_vertex>')[0]!;
    expect(roof).toContain('gl_VertexID');
    expect(roof).toContain('uHomePanes');
    expect(roof).toContain('arch.x -= uHomeDoor.x;');
    expect(roof).toContain('vPaneLocal = uDoorFaces.zw;');
    expect(roof).toContain('abs(position.z*uHomeShell.w-uHomeShell.y)<.002');
    expect(light).toContain('max(0.,p.y-vPaneLocal.y)');
    expect(light).toContain('length(vec2(x,max(0.,uHomeDoor.z-h*vPaneLocal.y)))');
    expect(light).toContain('outgoingLight *= aperture;');
    expect(roof).toContain('vPaneLocal = vec2(inner*(uFrameFaces.z-radius),inner);');
    const moulding = light.split('else if (vRoofReturn.x>.1) {')[1]!.split('} else if (p.z<wall')[0]!;
    expect(moulding).toContain('float shade = smoothstep(.43,1.,vPaneLocal.y);');
    expect(moulding).toContain('abs(vPaneLocal.y-.23)');
    expect(moulding).toContain('roll*relief*exposure');
    expect(leaf.w,id).toBeGreaterThan(.35);
    expect(leaf.z,id).toBeGreaterThan(0);
    const tip = light.split('if (vRoofReturn.x>1.5) {')[1]!.split('else if (vRoofReturn.x')[0]!;
    expect(tip).toContain('defined(HQ_SUN) && NUM_DIR_LIGHTS > 0');
    expect(tip).toContain('directionalLights[0].color.g>2.20');
    expect(tip).toContain('smoothstep(.50,.69,tip)*relief');
    expect(roof).toContain('vPaneLocal = midrib ?');
    expect(light).not.toContain('uHomePanes');
    expect(roof).not.toMatch(/transformed|vColor|position\s*[*+\-/]?=/);
    bind(other);
    expect(u.uHomeFull!.value).toBe(false);
    expect(geo.getAttribute('position')).toBe(position);
    expect(geo.getAttribute('color')).toBe(colors);
  }
  expect(programs.size).toBe(1);
  expect(pool.material('m:building-unknown',source)).toBe(source);
  other.dispose();
  pool.dispose();
  reset();
  source.dispose();
});

it('keeps the daylight cone inside the original porch lamp and receiver guards', async () => {
  const id = 'building-wave-cabin';
  await loadModels([id]);
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const classic = compile(source).fragmentShader;
  const reset = previewMaterial(source,'object',{value:1});
  const pool = new CatalogLighting();
  const {vertexShader,fragmentShader} = compile(pool.material('m:'+id,source) as THREE.Material);
  const vertex = vertexShader.replace(/\/\/[^\n]*|\s+/g,'');
  expect(vertex).toContain('vRoofReturn=vec2(0.);vPaneLocal=vec2(0.);if(uHomeFull){');
  expect(vertex).toContain('if((id>=uLampFaces.x&&id<uLampFaces.y)||(id>=uLampFaces.z&&id<uLampFaces.w))vRoofReturn.y=1.;');

  const glsl = fragmentShader.replace(/\/\/[^\n]*|\s+/g,'');
  const start = glsl.indexOf('if(uHomeLamp.y>0.&&vRoofReturn.x<.5&&vRoofReturn.y>.5&&p.z<wall+.08){');
  expect(start).toBeGreaterThan(0);
  const lamp = glsl.slice(start,glsl.indexOf('if(uHomeStack.z>0.',start));
  expect(lamp).toContain('vec3delta=p-uHomeLamp;');
  const prefix = 'outgoingLight+=vec3(1.,.58,.19)*glow;#ifdefined(HQ_SUN)&&NUM_DIR_LIGHTS>0';
  expect(lamp).toContain(prefix);
  const cone = lamp.split(prefix)[1]!;
  const gate = /^if\(uSceneStyle\.x>\.5&&uSceneStyle\.y<\.5&&directionalLights\[0\]\.color\.g>([\d.]+)\)\{/.exec(cone)!;
  const active = Object.entries(weather).filter(([,preset]) =>
    new THREE.Color(preset.sun).multiplyScalar(preset.energy).g > Number(gate[1]));
  expect(active.map(([name])=>name)).toEqual(['day']);
  expect(cone).toContain('floatdrop=max(0.,-delta.y);');
  expect(cone).toMatch(/floatradius=[.\d]+\+[.\d]+\*drop;/);
  expect(cone).toMatch(/floatflux=[.\d]+\*cone\*cone\*smoothstep\([.\d]+,[.\d]+,drop\)/);
  expect(cone).toContain('floatcone=max(0.,1.-dot(delta.xz,delta.xz)/(radius*radius));');
  expect(cone).toContain('floatroom=clamp(1.-outgoingLight.r,0.,1.);');
  expect(cone).toMatch(/outgoingLight\+=c\*vec3\([.\d,]+\)\*\(flux\*facing\*room\);\}#endif\}$/);
  expect(glsl.match(/floatcone=/g)).toHaveLength(1);
  for (const other of [...ids,'decoration-laneway-streetlamp']) {
    const shader = compile(pool.material('m:'+other,source) as THREE.Material);
    expect(shader.fragmentShader,other).not.toMatch(/uHomeLamp|flux\*facing\*room/);
  }
  pool.dispose();
  reset();
  expect(compile(source).fragmentShader).toBe(classic);
  source.dispose();
});

it('keeps the daylight spill on the low slabs beyond the villa sill', async () => {
  await loadModels(['building-myhouse','building-wave-cabin']);
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const reset = previewMaterial(source,'object',{value:1});
  const pool = new CatalogLighting();
  const key = 'm:building-myhouse';
  const {uniforms:u,fragmentShader} = compile(pool.material(key,source) as THREE.Material);
  expect(u.uHomeVilla!.value).toBe(true);
  const wave = compile(pool.material('m:building-wave-cabin',source) as THREE.Material);
  expect(wave.uniforms.uHomeVilla!.value).toBe(false);
  const glsl = fragmentShader.replace(/\/\/[^\n]*|\s+/g,'');
  const start = glsl.indexOf('if(uHomeVilla&&p.y<uHomeStep.w&&p.z<uHomeStep.x-uHomeStep.z){');
  expect(start).toBeGreaterThan(glsl.indexOf('floatflux=1.54*cone*cone'));
  const spill = glsl.slice(start,glsl.indexOf('floatroom=',start));
  expect(spill).toContain('apron=relief*smoothstep(0.,uHomeStep.w+aa,run)');
  expect(spill).toContain('facing*=1.-apron*(1.-tread)');
  expect(spill).toContain('flux+=.36*apron*tread*spread*spread;');
  expect(spill).not.toMatch(/texture|discard|diffuseColor|gl_FragCoord/);

  // Check the full mesh in its pre-fit local coordinates, including
  // both ranges reached by the fixture. Only the last three boxes
  // have any vertices below and beyond the front of the raised sill.
  const step = u.uHomeStep!.value as THREE.Vector4;
  const scale = (u.uHomeShell!.value as THREE.Vector4).w;
  const ranges = u.uLampFaces!.value as THREE.Vector4;
  const p = groupModelGeometry(key,'full')!.getAttribute('position');
  const inside = (i:number) => p.getY(i)*scale < step.w && p.getZ(i)*scale < step.x-step.z-.0001;
  for (let i=ranges.x; i<ranges.y; i++) expect(inside(i)).toBe(false);
  expect(ranges.w-ranges.z).toBe(3*36);
  for (let i=ranges.z; i<ranges.w; i+=36) {
    const slab = Array.from({length:36},(_,j)=>i+j);
    expect(slab.some(inside)).toBe(true);
    expect(Math.max(...slab.map(j=>p.getY(j)*scale))).toBeCloseTo(.5*step.w,4);
  }
  pool.dispose();
  reset();
  source.dispose();
});

it('limits landing return to the original portico shafts and walls between projecting courses', async () => {
  const cases = [
    ['building-myhouse',[11,14,71,107]],
    ['building-wave-cabin',[113,116]],
    ['building-pine-cabin',[]],
  ] as const;
  await loadModels(cases.map(([id])=>id));
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const pool = new CatalogLighting();
  for (const [id,receivers] of cases) {
    const key = 'm:'+id;
    const position = groupModelGeometry(key,'full')!.getAttribute('position');
    const parts = getSpec(id)!.parts;
    const shader = compile(pool.material(key,source) as THREE.Material);
    const u = shader.uniforms, scale = (u.uHomeShell!.value as THREE.Vector4).w;
    const starts = (u.uPorchStarts!.value as THREE.Vector4).toArray();
    const post = u.uPostBounds!.value as THREE.Vector4, wing = u.uWingBounds!.value as THREE.Vector2;
    expect(starts.slice(receivers.length),id).toEqual(Array(4-receivers.length).fill(position.count));
    for (const [slot,index] of receivers.entries()) {
      const first = starts[slot]!;
      // All three boxes have 36 vertices. Compare the actual merged
      // bounds of each mirror independently with the shared uniforms.
      const bounds = (start: number) => {
        const box = new THREE.Box3();
        for (let i=start; i<start+36; i++) {
          box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position,i).multiplyScalar(scale));
        }
        return box;
      };
      const wall = bounds(first), base = bounds(first+36), cap = bounds(first+72);
      const part = parts[index]!;
      const centre = wall.getCenter(new THREE.Vector3());
      expect(centre.x,id).toBeCloseTo(part.pos[0],3);
      expect(centre.z,id).toBeCloseTo(part.pos[2],3);
      expect(wall.min.y,id).toBeLessThan(base.max.y);
      expect(wall.max.y,id).toBeGreaterThan(cap.min.y);
      const height = slot<2 ? post.y : wing.x;
      const inverse = slot<2 ? post.w : wing.y;
      expect(height,id).toBeCloseTo(base.max.y,3);
      expect(inverse*(cap.min.y-height),id).toBeCloseTo(1,3);
      if (slot<2) {
        expect(Math.abs(centre.x),id).toBeCloseTo(post.x,3);
        expect((wall.max.x-wall.min.x)*post.z,id).toBeCloseTo(2,3);
      }
    }
    expect(shader.vertexShader).toContain('vec4 corner = vec4(id)-uPorchStarts;');
    expect(shader.fragmentShader).not.toContain('uPorchStarts');
  }
  pool.dispose();
  source.dispose();
});
