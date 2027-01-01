import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeState, setTerrain, setZone } from '../../_support/map-state';
import { terrainOf } from '../../_support/terrain-walls';
import { TerrainType } from '../../../core/model/types';
import { OFF_MAP_ZONE } from '../../../core/game/zones';
import { visibilityView } from '../../../view/map3d/geometry/terrain/visibility-view';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { CAP_RADIUS } from '../../../view/map3d/geometry/terrain/rounded-cap';
import { terraceFace } from '../../../view/map3d/draw/terrace-material';
import { groundControls } from '../../../view/map3d/draw/ground-material';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';
import { weather } from '../../../view/map3d/atmosphere/weather';
import { addLights } from '../../../view/map3d/scene/environment';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { RoadSurfaces3D } from '../../../view/map3d/layers/road-surfaces';
import type { MeshData } from '../../../view/map3d/geometry/types';

function vertices(mesh: MeshData): THREE.Vector3[] {
  return Array.from({ length: mesh.positions.length / 3 }, (_, i) => new THREE.Vector3().fromArray(mesh.positions, i * 3));
}

describe('terrain preview', () => {
  it('joins rolled caps, spherical corners and upright walls with no open edge above the slab', () => {
    const mesh = buildChunkTerrain(terrainOf(['M3']), 0, 0, true).solid;
    const points = vertices(mesh);
    const edges = new Map<string, number>();
    const key = (v: THREE.Vector3) => v.toArray().map(x => Math.round(x * 1e6)).join(',');
    for (let i = 0; i < mesh.index.length; i += 3) {
      const tri = mesh.index.slice(i, i + 3).map(j => points[j]!);
      expect(new THREE.Triangle(tri[0], tri[1], tri[2]).getArea()).toBeGreaterThan(1e-8);
      for (let j = 0; j < 3; j++) {
        const a = tri[j]!, b = tri[(j + 1) % 3]!;
        if (a.y === 0 && b.y === 0) continue;
        const edge = [key(a), key(b)].sort().join('/');
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    expect([...edges].filter(([, count]) => count !== 2)).toEqual([]);
    expect(mesh.uv?.length).toBe(points.length * 2);
    expect(mesh.uv?.every((v, i) => v === (i % 2 ? 0 : 3))).toBe(true);
  });

  it('marks only the straight face above a same-tier pool with its actual waterline', () => {
    for (const level of [1, 2, 3]) {
      const state = terrainOf([`M${level} W${level}`]);
      const { solid } = buildChunkTerrain(state,0,0,true);
      const markers = vertices(solid).filter((_,i) => solid.uv![2*i+1] === .25-level);
      expect(markers).toHaveLength(4);
      expect(new Set(markers.map(p => p.x)).size).toBe(1);
      expect(solid.uv!.length).toBe(solid.positions.length/3*2);
      expect(buildChunkTerrain(state,0,0).solid.uv).toBeUndefined();
    }
    for (const cells of ['M2 W1', 'M2 M1', 'M2 W2[f/s/s/s]']) {
      const { solid } = buildChunkTerrain(terrainOf([cells]),0,0,true);
      expect(solid.uv).not.toContain(-1.75);
    }
  });

  it('limits landing grass to the lowest exposed tier at a raised step', () => {
    const state = terrainOf(['M3 M1']);
    const mesh = buildChunkTerrain(state, 0, 0, true).solid;
    const bases = vertices(mesh).filter((_, i) => mesh.uv![i*2+1]! < 0);
    expect(bases.length).toBe(4);
    expect(bases.every(p => p.y === 1 || p.y === 2)).toBe(true);
    expect(mesh.uv!.length).toBe(mesh.positions.length/3*2);
  });

  it('continues the lower turf line around all four convex turns without a false shelf halfway up', () => {
    const state = terrainOf(['M1 M1 M1', 'M1 M3 M1', 'M1 M1 M1']);
    const mesh = buildChunkTerrain(state, 0, 0, true).solid;
    const seams = new Set<string>();
    const positions = vertices(mesh);
    const marks = mesh.uv!;
    // Every vertex at the foot of the tall wall shares a landing marker,
    // including the duplicated vertices of the straight and curved sections.
    positions.forEach((v, i) => {
      if (marks[2*i] !== 3) return;
      const landing = marks[2*i+1]!;
      if (v.y > 2) expect(landing).toBe(0);
      if (v.y !== 1) return;
      const key = [v.x, v.z].map(n => n.toFixed(5)).join(',');
      seams.add(key);
      expect(landing).toBe(-1);
    });
    expect(seams.size).toBeGreaterThan(8);
    expect(marks.length).toBe(positions.length * 2);
  });

  it('culls one buried slab under four columns and restores it on a cut or layer peel', () => {
    const state = terrainOf(['M1 M1', 'M1 M1']);
    const count = (cells: typeof state, hq: boolean) => buildChunkTerrain(cells, 0, 0, hq).ground.index.length;
    const plain = terrainOf(['. .', '. .']);
    const all = count(plain, true);
    expect(count(state, false)).toBe(count(plain, false));
    expect(count(state, true)).toBe(all - 6);
    expect(count(visibilityView(state, new Set([1])), true)).toBe(all);
    const trimmed = terrainOf(['M1 M1', 'M1 M1[f/s/s/s]']);
    expect(count(trimmed, true)).toBe(all);
  });

  it('preserves manual cut geometry and the complete water and waterfall buffers', () => {
    const state = terrainOf(['M2[f/s/s/s] W2 W1 W0']);
    const classic = buildChunkTerrain(state, 0, 0);
    const preview = buildChunkTerrain(state, 0, 0, true);
    expect(preview.solid.positions).toEqual(classic.solid.positions);
    expect(preview.fall).toEqual(classic.fall);
    expect(preview.water).toEqual(classic.water);
    expect(preview.under).toEqual(classic.under);
    expect(classic.ground.uv).toBeUndefined();
    expect(classic.solid.uv).toBeUndefined();
  });

  it('checks all four buckets before dropping a slab at a chunk corner', () => {
    const state = makeState(32, 32);
    const count = () => buildChunkTerrain(state, 0, 0, true).ground.index.length;
    const before = count();
    setTerrain(state, 15, 15, TerrainType.Mountain, 2);
    setTerrain(state, 16, 15, TerrainType.Mountain, 1);
    setTerrain(state, 15, 16, TerrainType.Mountain, 1);
    expect(count()).toBe(before);
    setTerrain(state, 16, 16, TerrainType.Mountain, 1);
    expect(count()).toBe(before - 6);
  });

  it('matches bank weights at the shared edge of two independently meshed buckets', () => {
    const state = makeState(32, 16);
    setZone(state, 16, 7, OFF_MAP_ZONE);
    setTerrain(state, 16, 11, TerrainType.Water, 0);
    for (const cx of [0, 1]) {
      const { ground } = buildChunkTerrain(state, cx, 0, true);
      const weights = new Map<number, number>();
      vertices(ground).forEach(({ x, y, z }, i) => {
        if (x === 0 && y > 0) weights.set(z, ground.uv![2 * i + 1]!);
      });
      expect(weights.get(-1)).toBe(1);
      expect(weights.get(0)).toBe(1);
      expect(weights.get(1)).toBe(0);
      expect(weights.get(2.5)).toBe(1);
    }
  });

  it('changes texture and turf in place and rebuilds the mesh only for a bevel change', () => {
    const state = terrainOf(['M1']);
    const scene = new THREE.Scene();
    const layer = new TerrainLayer3D({
      scene, meshState: () => state, hiddenLayers: () => new Set(), numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    layer.buildAll(state);
    const key = layer.opaqueMat.customProgramCacheKey();
    const triangleCount = () => scene.children.reduce((n, obj) => n + (obj as THREE.Mesh).geometry.index!.count / 3, 0);
    const count = triangleCount();
    layer.setPreview(true, { value: 0 });
    expect(layer.flush()).toBe(true);
    expect(triangleCount()).toBeGreaterThan(count);
    layer.setTerrainOptions({ texture: false, turf: false });
    expect(layer.flush()).toBe(false);
    expect(groundControls(layer.opaqueMat).value.toArray()).toEqual([0, 0]);
    layer.setTerrainOptions({ bevel: false });
    expect(layer.flush()).toBe(true);
    expect(triangleCount()).toBe(count);
    layer.setPreview(false, { value: 0 });
    layer.flush();
    expect(layer.opaqueMat.customProgramCacheKey()).toBe(key);
    expect(triangleCount()).toBe(count);
    layer.dispose();
  });

  it('smooths rolled terrace normals before shading and retains the coast normal hook', () => {
    const state = terrainOf(['M1']);
    const layer = new TerrainLayer3D({
      scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
      numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    const compile = () => {
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      layer.opaqueMat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      return shader;
    };
    const classic = compile();
    layer.setPreview(true, { value: 0 });
    const { vertexShader, fragmentShader } = compile();
    expect(vertexShader).toContain('vRoll = radial');
    const groundEnabled = fragmentShader.indexOf('if (uLand.x > 0. || uLand.y > 0.)');
    expect(groundEnabled).toBeGreaterThan(fragmentShader.indexOf('#include <color_fragment>'));
    expect(groundEnabled).toBeLessThan(fragmentShader.indexOf('float lawn ='));
    // Walls and wet banks must retain the tier pigment too. Limit the
    // check to the land hook before the separate coast coverage pass.
    const flat = fragmentShader.slice(groundEnabled,fragmentShader.indexOf('#include <alphamap_fragment>'));
    expect(flat).toContain('float lawn = landGain;');
    expect(flat).not.toMatch(/diffuseColor(?:\.[rgba]+)?\s*[*+/-]?=/);
    expect(flat).toContain('landGain = mix(earth,lawn,grassShare);');
    expect(fragmentShader).toContain('reflectedLight.directDiffuse *= landGain');
    const coverage = fragmentShader.indexOf('grassShare = mix(grassShare,1.-sand,overlap)');
    const absorption = fragmentShader.indexOf('float canopy = grassShare *');
    expect(coverage).toBeGreaterThan(groundEnabled);
    expect(fragmentShader).toContain('bladeShade = seamShade;');
    expect(fragmentShader).toContain('bladeShade = mix(bladeShade,seamShade,overlap);');
    expect(absorption).toBeGreaterThan(coverage);
    expect(fragmentShader).not.toContain('vColor.g > max(vColor.r,vColor.b)');
    const roll = fragmentShader.indexOf('mat3(viewMatrix)*vRoll');
    const shore = fragmentShader.indexOf('shoreNormal');
    expect(roll).toBeGreaterThan(fragmentShader.indexOf('#include <normal_fragment_begin>'));
    expect(shore).toBeGreaterThan(0);
    expect(Math.max(roll, shore)).toBeLessThan(fragmentShader.indexOf('#include <lights_fragment_begin>'));
    layer.setPreview(false, { value: 0 });
    expect(compile().fragmentShader).toEqual(classic.fragmentShader);
    layer.dispose();
  });

  it('lights exposed terrace faces with the scene and the full tier colour after Lambert shading', () => {
    const state = terrainOf(['M1','M2']);
    const layer = new TerrainLayer3D({
      scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
      numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    layer.setPreview(true, {value:0});
    const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    layer.opaqueMat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    const fragment = shader.fragmentShader;
    const start = fragment.indexOf('#if NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0');
    expect(start).toBeGreaterThan(fragment.indexOf('#include <aomap_fragment>'));
    const wall = fragment.slice(start,fragment.indexOf('vec3 outgoingLight ='));
    expect(wall).toContain('vGridW.y < vBank.x');
    expect(wall).toContain('abs(dot(normal,vertical))');
    expect(wall).toContain('wall*(1.-grassShare)');
    expect(wall).toContain('directionalLights[0].color');
    expect(wall).toContain('hemisphereLights[0].groundColor');
    // Both additions vanish with no sun. Let the existing scene sky
    // control the second bounce, including moonlit and snowy previews.
    expect(wall).toContain('float altitude = max(0.,dot(sunDir,vertical))');
    expect(wall).toContain('float daylight = (1.-uSceneStyle.y)*smoothstep(.66,2.28,directionalLights[0].color.g)');
    expect(wall).toContain('returnFlux *= altitude*(1.44-.39*sideSun + daylight*(.75-.14*sideSun))');
    expect(wall).toContain('returnFlux += (.079 + .415*altitude*daylight)*hemisphereLights[0].skyColor');
    expect(wall).toContain('reflectedLight.indirectDiffuse += diffuseColor.rgb * returnFlux');
    // No inverse pigment gain, additional texture taps or replacement colour.
    expect(wall).not.toMatch(/diffuseColor(?:[.][rgba]+)?\s*[*+/-]?=|\/\s*(?:max\([^;]*)?diffuseColor|texture\w*\(|meadowNoise\(/);
    layer.dispose();
  });

  it('attenuates the landing bounce gently at recesses and only trusts cast shadows on sun-facing cuts', () => {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x95b861 });
    const { onBeforeCompile, customProgramCacheKey } = material;
    const paint = material.color.clone();
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    const restore = previewMaterial(material, 'ground', { value: 0 });
    try {
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    } finally {
      restore();
      material.dispose();
    }
    expect(material.onBeforeCompile).toBe(onBeforeCompile);
    expect(material.customProgramCacheKey).toBe(customProgramCacheKey);
    expect(material.color).toEqual(paint);
    expect(material.vertexColors).toBe(true);

    // Both adjustments must scale the same RGB vector before it meets the
    // original paint. Fully covered grass receives none of the added light.
    const glsl = shader.fragmentShader.replace(/\/\/[^\n]*|\s+/g, '');
    expect(glsl).toContain('floatexposed=wall*(1.-grassShare);');
    const add = 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*returnFlux*(landGain*exposed);';
    expect(glsl).toContain(add);
    const fill = glsl.slice(glsl.indexOf('if(cutExposure>0.'), glsl.indexOf(add));
    expect(fill.match(/returnFlux[^;]+;/g)).toHaveLength(3);
    expect(fill).toContain('returnFlux*=mix(1.,cutExposure,daylight);');
    expect(fill).not.toMatch(/returnFlux\.|directDiffuse|diffuseColor|vColor/);
    const adjustment = fill.slice(fill.indexOf('returnFlux*='));
    expect(adjustment).not.toMatch(/vec[234]|rgb|skyLight|sunBounce/);
    expect(adjustment).not.toContain('turfSun');
    const occlusion = /floatcastShade=\(1\.-smoothstep\(([\d.]+),([\d.]+),landingVisibility\)\)/.exec(adjustment)!;
    const facing = /\*smoothstep\(([\d.]+),([\d.]+),dot\(normal,sunDir\)\);returnFlux/.exec(adjustment)!;
    const shade = /returnFlux\*=1\.-([\d.]+)\*daylight\*castShade;#endif\}$/.exec(adjustment)!;

    // Evaluate only the dimensionless return multiplier in full daylight.
    // Take the widths and gains from the actual preview material.
    const opening = /floatopening=smoothstep\(\.0,([\d.]+),edge-\.14\*roots-\.18\*\(landPatch-\.5\)\);/.exec(glsl)!;
    const clearance = /floatclearance=smoothstep\(\.0,([\d.]+),base\);/.exec(glsl)!;
    expect(glsl).toContain('cutExposure=.56+.24*opening+.20*clearance+');
    const seam = /\+([\d.]+)\*chalk\*vein\+\(\.45\*relief-\.24\*clay\)\*wallDetail;/.exec(glsl)!;
    const access = /cutExposure\*=([\d.]+)\+([\d.]+)\*opening\*clearance;/.exec(glsl)!;
    const bounce = (edge: number, base: number, visibility: number, incidence = 1, extra = 0) => {
      const open = THREE.MathUtils.smoothstep(edge, 0, Number(opening[1]));
      const clear = THREE.MathUtils.smoothstep(base, 0, Number(clearance[1]));
      const exposure = .56 + .24*open + .20*clear + extra;
      const shadow = 1 - THREE.MathUtils.smoothstep(visibility, Number(occlusion[1]), Number(occlusion[2]));
      const facingSun = THREE.MathUtils.smoothstep(incidence, Number(facing[1]), Number(facing[2]));
      return exposure * (Number(access[1]) + Number(access[2])*open*clear) * (1-Number(shade[1])*shadow*facingSun);
    };
    // Neutral roots on a unit step. Compare bare soil just outside each
    // fringe with the same soil in the open, away from sediment and clay.
    expect(bounce(.38, .318, 1)).toBeCloseTo(1);
    expect(bounce(.38, .318, 0)).toBeCloseTo(.68);
    expect(bounce(.38, .318, 0, -.5)).toBeCloseTo(1);
    expect(bounce(.38, .318, 0, 0)).toBeCloseTo(1);
    expect(bounce(.38, .318, 0, .075)).toBeCloseTo(.84);
    expect(bounce(.38, .318, .29)).toBeCloseTo(.84);
    expect(bounce(.38, .318, .6)).toBeCloseTo(1);
    for (const [edge, base] of [[.06, .638], [.618, .08]] as const) {
      const lit = bounce(edge, base, 1);
      expect(lit).toBeGreaterThan(.7);
      expect(lit).toBeLessThan(.8);
      expect(bounce(edge, base, 0)).toBeCloseTo(.68*lit);
      expect(bounce(edge, base, .5)).toBeGreaterThan(.98*lit);
      expect(bounce(edge, base, 0, -.5)).toBeCloseTo(lit);
    }
    // Bound shadowed chalk against sunlit neutral soil even with peak
    // vein and relief. Each noise source lies in [0,1].
    expect(glsl).toContain('floatrelief=.24*(mineral-.5)+.143*(grain-.5)+.112*(landPatch-.5);');
    const brightest = Number(seam[1]) + .45 * (.24 + .143 + .112) * .5;
    expect(bounce(1, 1, 0, 1, brightest)).toBeLessThan(.85);
  });

  it('confines open-sky return to the exposed cut in graded daytime lighting', () => {
    const state = terrainOf(['M1 M2']);
    const layer = new TerrainLayer3D({
      scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
      numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    const compile = () => {
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      layer.opaqueMat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      return shader.fragmentShader;
    };
    const classic = compile();
    expect(classic).not.toMatch(/cutExposure|landingVisibility|castShade/);
    layer.setPreview(true, { value: 0 });
    const fragment = compile();
    // Only the full terrace path assigns exposure after the pool strip.
    // Exclude the shared slab, submerged foot, and flat landing.
    expect(fragment.match(/cutExposure =/g)).toHaveLength(2);
    expect(fragment).toContain('float cutExposure = 0.;');
    const shelf = fragment.slice(fragment.indexOf('float base = p.y - landing;'), fragment.indexOf('float sub ='));
    expect(shelf).toContain('if (base > 0.)');
    expect(shelf).toContain('cutExposure = .56 + .24*opening + .20*clearance');
    const gate = /cutExposure > 0\. && uSceneStyle\.x > \.5 && directionalLights\[0\]\.color\.g > ([.0-9]+)/.exec(fragment)!;
    expect(gate.index).toBeGreaterThan(fragment.indexOf('if (exposed > 0.)'));
    const active = Object.entries(weather).filter(([,preset]) =>
      new THREE.Color(preset.sun).multiplyScalar(preset.energy).g > Number(gate[1]));
    expect(active.map(([name]) => name)).toEqual(['day']);
    const fill = fragment.slice(gate.index, fragment.indexOf('reflectedLight.indirectDiffuse += diffuseColor.rgb * returnFlux'));
    expect(fill).toContain('returnFlux *= mix(1.,cutExposure,daylight);');
    expect(fill).not.toMatch(/diffuseColor|vColor|texture|meadowNoise|discard/);
    // Only a single shadowed sun supplies the landing sample.
    expect(fill).toMatch(/#if defined\(USE_SHADOWMAP\) && NUM_DIR_LIGHTS == 1 && NUM_DIR_LIGHT_SHADOWS == 1[^#]*landingVisibility[^#]*returnFlux \*= [^;]*castShade;\s*#endif/);
    const access = /cutExposure \*= ([.\d]+) \+ ([.\d]+)\*opening\*clearance;/.exec(shelf)!;
    expect(Number(access[1])).toBeCloseTo(.90);
    expect(Number(access[1])+Number(access[2])).toBeCloseTo(1);
    layer.setPreview(false, { value: 0 });
    expect(compile()).toEqual(classic);
    layer.dispose();
  });

  it('keeps both grass margins attached while exposing the centre of a raised bank', () => {
    // Each signed field occupies [-.5,.5]. Test all simultaneous extrema
    // of the actual shader gains, including the isolated sprigs at the foot.
    const source = terraceFace.replace(/\/\/[^\n]*|\s+/g,'');
    const band = /floatsod=([.\d]+)\+([.\d]+)\*\(landPatch-\.5\)\*uLand.y\+([.\d]+)\*roots\+([.\d]+)\*blade\+([.\d]+)\*scallop.x;/.exec(source)!;
    const foot = /floattipsY=([.\d]+)\+([.\d]+)\*\(grain-\.5\)\*wallDetail\+([.\d]+)\*\(fleck-\.5\)\*hairs-([.\d]+)\*roots\+([.\d]+)\*scallop.y\+([.\d]+)\*sprig;/.exec(source)!;
    const extrema = (coefficients: RegExpExecArray, sprig = false) => {
      const [mid, a, b, c, e, shoot = 0] = coefficients.slice(1).map(Number);
      const span = .5 * (a! + b! + c! + e!);
      return { min: mid! - span, max: mid! + span + (sprig ? shoot : 0) };
    };
    const crest = extrema(band), landing = extrema(foot,true);
    expect(crest.min).toBeGreaterThan(CAP_RADIUS);
    expect(landing.min).toBeGreaterThan(0);
    expect(landing.max).toBeLessThan(.12);
    expect(1 - crest.max - landing.max).toBeGreaterThan(.55);
    expect(source).toContain('floatlanding=vBank.y<0.?-vBank.y:');
    expect(source).toContain('foot=(1.-smoothstep(tipsY-softTip,tipsY+softTip,base))*uLand.x;');
  });

  it('lights projecting grass clumps only below a dry daylight roll, with no new samples', () => {
    const state = terrainOf(['M1 M2 W2']);
    const layer = new TerrainLayer3D({
      scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
      numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    const compile = () => {
      const s = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      layer.opaqueMat.onBeforeCompile(s, {} as THREE.WebGLRenderer);
      return s.fragmentShader;
    };
    try {
      const stock = compile();
      expect(stock).not.toContain('skirtLight');
      layer.setPreview(true, {value: 0});
      const glsl = compile().replace(/\/\/[^\n]*|\s+/g, '');
      const start = glsl.indexOf('lawn+=.17*fringeLight*shoulder;');
      const end = glsl.indexOf('floatlanding=vBank.y');
      const gain = glsl.slice(start, end);
      expect(start).toBeGreaterThan(glsl.indexOf('earth=mix(.55,.24,wet);'));
      expect(end).toBeGreaterThan(start);
      expect(glsl.indexOf('if(foot>0.)lawn=toe')).toBeGreaterThan(end);
      expect(glsl.indexOf('landGain=mix(earth,lawn,grassShare);')).toBeGreaterThan(end);
      expect(gain).not.toMatch(/vec[234]|texture|meadowNoise|vColor|diffuseColor|turf|earth|grassShare/);
      const gate = /#ifNUM_DIR_LIGHTS==1if\(uSceneStyle\.x>\.5&&uSceneStyle\.y<\.5&&directionalLights\[0\]\.color\.g>([\d.]+)\)/.exec(gain)!;
      const active = Object.entries(weather).filter(([,preset]) =>
        new THREE.Color(preset.sun).multiplyScalar(preset.energy).g > Number(gate[1]));
      expect(active.map(([name]) => name)).toEqual(['day']);
      expect(gain).toContain('floatskirtLight=shoulder*fold*wallDetail;');
      expect(glsl).toContain('floatshoulder=smoothstep(.03,.196,depth)*uLand.x;');
      expect(glsl).toContain('floatwallDetail=(1.-smoothstep(.066,.21,footprint))*uLand.y;');
      // Resolve bounds from the compiled linear-light expression. Roots,
      // blade and the staggered row each span at most [-.5,.5].
      const terms = /lawn\+=skirtLight\*\(([\d.]+)\+([\d.]+)\*roots\+([\d.]+)\*blade\+([\d.]+)\*scallop\.y\);/.exec(gain)!;
      const neutral = Number(terms[1]);
      const excursion = .5*(Number(terms[2])+Number(terms[3])+Number(terms[4]));
      expect(neutral).toBeGreaterThan(0);
      expect(neutral-excursion).toBeGreaterThan(-.16);
      expect(neutral+excursion).toBeLessThan(.42);
      layer.setPreview(false, {value: 0});
      expect(compile()).toEqual(stock);
    } finally {
      layer.dispose();
    }
  });

  it('assigns the existing sky filter to open daylight lawns and dry landings only', () => {
    const scene = new THREE.Scene();
    addLights(scene);
    const state = terrainOf(['M1 M2']);
    const layer = new TerrainLayer3D({
      scene, meshState: () => state, hiddenLayers: () => new Set(),
      numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    const compile = () => {
      const s = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      layer.opaqueMat.onBeforeCompile(s, {} as THREE.WebGLRenderer);
      return s.fragmentShader;
    };
    const stock = compile();
    layer.setPreview(true, { value: 2 });
    const fragment = compile();
    expect(stock).not.toContain('turfSun');
    const light = THREE.ShaderChunk.lights_fragment_begin;
    // The landing takes the filtered shadow before the wall's own
    // incidence modifies direct light and the existing lawn signal.
    expect(fragment).toMatch(/float landingVisibility = 1\.;\s*#include <lights_fragment_begin>/);
    expect(light.match(/landingVisibility\s*=/g)).toHaveLength(1);
    const turf = light.slice(light.lastIndexOf('#ifdef HQ_TURF', light.indexOf('landingVisibility')))
      .split('#endif')[0]!.replace(/\/\/[^\n]*|\s+/g, '');
    const filtered = light.indexOf('visibility = mix(visibility, smoothstep');
    expect(filtered).toBeGreaterThan(-1);
    expect(light.indexOf('landingVisibility')).toBeGreaterThan(filtered);
    expect(turf).toContain('landingVisibility=visibility;floatincidence=dot(geometryNormal,directLight.direction);');
    expect(turf).toMatch(/visibility\*=[^;]*incidence[^;]*;turfSun=vec3\(bands,veil,visibility\);/);
    expect(fragment).toContain('vec3 turfSun = vec3(-3.,0.,0.);');
    expect(fragment.indexOf('vec3 turfSun')).toBeLessThan(fragment.indexOf('#include <lights_fragment_begin>'));
    expect(fragment.match(/meadowNoise\(skyUV\)/g)).toHaveLength(1);
    const start = fragment.indexOf('vec2 skyUV =');
    expect(start).toBeGreaterThan(fragment.indexOf('#include <aomap_fragment>'));
    const range = fragment.slice(start, fragment.indexOf('reflectedLight.directDiffuse *= landGain;'));
    expect(range).toContain('uSceneStyle.x > .5 && uSceneStyle.y < .5');
    const sun = /directionalLights\[0\]\.color\.g > ([\d.]+)/.exec(range)!;
    const active = Object.entries(weather).filter(([,p]) =>
      new THREE.Color(p.sun).multiplyScalar(p.energy).g > Number(sun[1]));
    expect(active.map(([name]) => name)).toEqual(['day']);
    expect(range).not.toMatch(/diffuseColor(?:\.[rgba]+)?\s*[*+/-]?=|indirectDiffuse|texture\w*\(|discard/);
    expect(range).toContain('float receptor = mix(ledge,opening,grassShare);');
    expect(range).toContain('float cover = reach*dry*sod*receptor*fringe;');
    expect(range).toContain('shadeCloud *= 1.-cover;');
    expect(fragment).toContain('sunBounce *= 1.-landingCover;');
    expect(fragment.indexOf('shadeCloud *= 1.-cover;')).toBeLessThan(fragment.indexOf('vec3 outgoingLight ='));

    // A covered meadow must keep its existing illumination close to the
    // camera, in full tree shadow and along a submerged edge.
    const smooth = (name: string, value: number) => {
      const r = new RegExp('float ' + name + ' = (?:1\\.-)?smoothstep\\(([-.0-9]+),([.0-9]+),').exec(range)!;
      return THREE.MathUtils.smoothstep(value, Number(r[1]), Number(r[2]));
    };
    expect(smooth('reach', 17)).toBe(0);
    expect(smooth('reach', 33)).toBe(1);
    expect(smooth('opening', 0)).toBe(0);
    expect(smooth('opening', 1)).toBe(1);
    expect(1 - smooth('dry', 1)).toBe(0);
    expect(smooth('fringe', -3 + 1.35 * .5)).toBe(0);
    const gain = /directDiffuse \*= 1\.-([.\d]+)\*cover\*\(1\.-([.\d]+)\*turfSun\.y\)/.exec(range)!;
    const transfer = (amount: number, veil: number) => 1 - Number(gain[1]) * amount * (1 - Number(gain[2]) * veil);
    expect(transfer(0, 1)).toBe(1);
    expect(transfer(1, 0)).toBeGreaterThan(.55);
    expect(transfer(1, 1)).toBeGreaterThan(transfer(1, 0));
    expect(transfer(1, 1)).toBeLessThan(1);
    layer.setPreview(false, { value: 2 });
    expect(compile()).toEqual(stock);
    layer.dispose();
  });

  it('restores the original road feather after comparisons', () => {
    const layer = new RoadSurfaces3D({
      scene: new THREE.Scene(), state: makeState, hiddenLayers: () => new Set(), maxAnisotropy: () => 1,
      disposed: () => false, requestRender: () => {}, rebuildOwed: () => {},
    });
    const key = layer.material.customProgramCacheKey();
    layer.setPreview(true);
    expect(layer.material.customProgramCacheKey()).not.toBe(key);
    layer.setPreview(false);
    expect(layer.material.customProgramCacheKey()).toBe(key);
    layer.dispose();
  });
});
