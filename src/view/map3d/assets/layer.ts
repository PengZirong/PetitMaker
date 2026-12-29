import { coastDetailRange } from './coast-detail';
import { indexCorners } from './corner-index';
import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';
import { outsideFade } from '../draw/solid-range';
import { ensureFadeRadius, type ProximityFade } from '../draw/proximity-fade';
import { groupModelGeometry } from '../models/build-model';
import { flowerGeometry, flowerMaterial, FlowerShadows, gardenFlower } from './flowers';
import { campMaterial, hearthDepth } from './camp-material';
import { blossomKey, bonfireKey, campCraft, outingCraft } from './outings';
import { basketMaterial, poseBasket } from './basket';
import { DAISIES, gardenCraft } from './garden-craft';
import { districtLandmark } from './district';
import { detailedModel, structuralGroup } from './craft';
import { finishAtlas, finishMaterial, surfaceOf, type Surface } from './finish';
import type { createLoader, Replacement } from './gltf';

const library = import.meta.glob<string>('./library/*.{gltf,glb}', { query: '?url', import: 'default' });

/** Preview-owned variants. Original groups, including joined shapes, keep their placement and
 * ownership. A missing, loading or failed external model continues to use the local catalog. */
export class AssetLayer {
  private originals = new Map<InstanceGroup, THREE.Material | THREE.Material[]>();
  private materials = new Map<Surface, THREE.Material>();
  private solids = new Map<Surface, THREE.Material>();
  private hearth?: THREE.Material;
  private blossom?: THREE.Material;
  private lantern?: THREE.Material;
  private fireDepth?: THREE.MeshDepthMaterial;
  private fireCaster?: {mesh: THREE.Mesh; prior?: THREE.Material};
  private flowerShadows = new FlowerShadows();
  private basketShadows = new FlowerShadows(poseBasket);
  private baskets?: THREE.Material;
  private rockDepth?: THREE.MeshDepthMaterial;
  private rockCasters = new Map<THREE.InstancedMesh, THREE.Material | undefined>();
  private solidPetals?: THREE.Material;
  private petals?: THREE.Material;
  private breeze = { value: new THREE.Vector2() };
  animated = false;

  setBreeze(time: number, enabled: boolean): void {
    this.breeze.value.set(time, Number(enabled));
  }
  private atlas?: THREE.DataTexture;
  private detailed = new Map<string, THREE.BufferGeometry | null>();
  private replacements = new Map<string, Replacement | null>();
  // Exports and fixed-frame reviews can wait for local GLBs without
  // preventing interactive previews from rendering the catalog fallback.
  private loading = new Set<Promise<void>>();
  async settle(): Promise<void> { await Promise.all(this.loading); }
  private loader?: ReturnType<typeof createLoader>;
  private disposed = false;
  private pickers = new Map<THREE.InstancedMesh, THREE.InstancedMesh['raycast']>();

  // The open spaces between pilings and handrails are visual. Ray tests still
  // use the original solid platform, including the flat top of the gangway.
  private keepCatalogPick(group: InstanceGroup): void {
    const mesh = group.mesh;
    if (this.pickers.has(mesh)) return;
    const pick = mesh.raycast;
    this.pickers.set(mesh, pick);
    mesh.raycast = (rc, hits) => {
      const drawn = mesh.geometry;
      const sphere = mesh.boundingSphere;
      try {
        mesh.geometry = group.geo;
        mesh.boundingSphere = null;
        pick.call(mesh, rc, hits);
      } finally {
        mesh.geometry = drawn;
        mesh.boundingSphere = sphere;
      }
    };
  }

  constructor(private renderer: THREE.WebGLRenderer, private fade: ProximityFade, private invalidate: () => void) {}

  private surface(key: string, detail: boolean, solid: boolean): THREE.Material {
    if (detail && key==='m:'+DAISIES) return this.baskets ??= basketMaterial(this.fade,this.breeze);
    if (detail && campCraft(key)) {
      this.atlas ??= finishAtlas();
      if (key === blossomKey) return this.blossom ??= campMaterial(this.fade,this.atlas,this.breeze,false,true);
      return key === bonfireKey ? (this.hearth ??= campMaterial(this.fade,this.atlas,this.breeze,true))
        : (this.lantern ??= campMaterial(this.fade,this.atlas,this.breeze,false));
    }
    const finish = surfaceOf(key);
    const pool = solid ? this.solids : this.materials;
    let mat = pool.get(finish);
    if (!mat) {
      this.atlas ??= finishAtlas();
      mat = finishMaterial(solid ? undefined : this.fade, this.atlas, finish, this.breeze);
      pool.set(finish, mat);
    }
    return mat;
  }

  private replacement(key: string, geo: THREE.BufferGeometry): Replacement | null {
    if (this.replacements.has(key)) return this.replacements.get(key) ?? null;
    this.replacements.set(key, null);
    if (!key.startsWith('m:') || key.includes('|')) return null;
    const file = './library/' + key.split(':')[1];
    const resolve = library[file + '.glb'] ?? library[file + '.gltf'];
    if (!resolve) return null;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bounds = geo.boundingBox!.clone();
    const loading = Promise.all([import('./gltf'), resolve()]).then(async ([mod, url]) => {
      if (this.disposed) return;
      this.loader ??= mod.createLoader(this.renderer);
      const asset = await this.loader.read(url, bounds, this.fade);
      if (this.disposed) { asset.dispose(); return; }
      if (key === 'm:decoration-stone-garden-mossy-rock') {
        // Half turns preserve the rectangular footprint. Use the actual
        // instance translation for stable variation instead of slot order.
        const mat = asset.material, base = mat.onBeforeCompile;
        const cache = mat.customProgramCacheKey();
        mat.customProgramCacheKey = () => cache + '|moss-turn';
        const pose = `
          float patchSeed = fract(dot(instanceMatrix[3].xz,vec2(.357,.753)));
          float facing = patchSeed < .5 ? -1. : 1.;
        `;
        const offset = `
          transformed.xz *= facing*(.855+.107*patchSeed);
          transformed.y = transformed.y * (.876+.102*fract(7.*patchSeed)) - .028;
        `;
        mat.onBeforeCompile = (shader,renderer) => {
          base.call(mat,shader,renderer);
          shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
            #include <beginnormal_vertex>
            ${pose}
            objectNormal.xz *= facing;
          `).replace('#include <begin_vertex>', `
            #include <begin_vertex>
            ${offset}
            #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
              vColor.rgb *= mix(vec3(.82,.89,.90),vec3(1.12,1.06,.85),patchSeed);
            #endif
          `);
        };
        this.rockDepth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});
        this.rockDepth.onBeforeCompile = shader => {
          shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n' + pose + offset);
        };
      }
      this.replacements.set(key, asset);
      this.invalidate();
    }).catch((error: unknown) => {
      if (!this.disposed) console.warn('Using catalog model for ' + key, error);
    }).finally(() => { this.loading.delete(loading); });
    this.loading.add(loading);
    return null;
  }

  /** A single material and mesh serve each group. Its nearest visible-scale instance sets
   * the LOD so a close shot need not rebuild every building across the island. */
  update(groups: ReadonlyMap<string, InstanceGroup>, distance: number, eye?: THREE.Vector3, fov = 55): void {
    // Compare projected sizes, bounded to avoid promoting the entire map for
    // very long lenses. Lite never supplies an eye inside this range.
    const lensScale = THREE.MathUtils.clamp(Math.tan(fov * Math.PI / 360) / Math.tan(55 * Math.PI / 360), .69, 1.18);
    let recast = false;
    let fireMesh: THREE.Mesh | undefined;
    this.animated = false;
    for (const [key, group] of groups) {
      const flower = gardenFlower(key);
      if (!group.mesh.count || (!flower && !structuralGroup(key))) continue;
      let range = distance;
      if (eye && distance < 64) {
        let squared = Infinity;
        for (const inst of group.instances) {
          if (!inst) continue;
          squared = Math.min(squared, (eye.x - inst.x) ** 2 + (eye.y - inst.y) ** 2 + (eye.z - inst.z) ** 2);
        }
        if (Number.isFinite(squared)) range = Math.sqrt(squared) * lensScale;
      }
      const replacement = !flower && range < 40 ? this.replacement(key, group.geo) : null;
      let geometry = group.geo;
      if (replacement && this.rockDepth && key === 'm:decoration-stone-garden-mossy-rock') {
        if (!this.rockCasters.has(group.mesh)) this.rockCasters.set(group.mesh, group.mesh.customDepthMaterial);
        group.mesh.customDepthMaterial = this.rockDepth;
      }
      if (replacement) geometry = replacement.geometry;
      // Keep the three- to four-cell village facades and the 20-cell
      // pier readable after single-cell furniture drops its fine trim.
      else if (range < (key === 'm:facility-station' ? 86 : districtLandmark(key) ? 49 : 27)) {
        const boundary = flower ? 11.5 : coastDetailRange(key);
        const compact = boundary !== undefined && range > boundary;
        const cacheKey = compact ? key + '|middle' : key;
        if (!this.detailed.has(cacheKey)) {
          const model = flower ? flowerGeometry(key, compact) : detailedModel(key, compact);
          if (model && (key.startsWith('m:building-') || key==='m:'+DAISIES
            || key==='m:decoration-moonlit-crane-plum-pavilion' || (compact && !flower))) indexCorners(model);
          this.detailed.set(cacheKey, model);
        }
        geometry = this.detailed.get(cacheKey) ?? group.geo;
      } else if (range > 64 && key.startsWith('m:')) {
        geometry = groupModelGeometry(key, 'lite') ?? group.geo;
        ensureFadeRadius(geometry);
      }
      if (geometry !== group.geo && (replacement || flower || gardenCraft(key) || outingCraft(key) || districtLandmark(key) || key === 'm:decoration-laneway-streetlamp'
        || key === 'm:building-myhouse' || key === 'm:furniture-park-bench'
        || key === 'm:decoration-stone-garden-mossy-rock' || key === 'm:facility-station'
        || key === 'm:decoration-green-street-patio-umbrella' || key === 'm:furniture-sunflower-lounger')) {
        this.keepCatalogPick(group);
      }
      if (!this.originals.has(group)) this.originals.set(group, group.mesh.material);
      if (key === bonfireKey && !replacement && range < 27 && geometry !== group.geo) fireMesh = group.mesh;
      if (this.breeze.value.y && range < 27 && (flower || group.mesh === fireMesh
        || key === 'm:decoration-green-street-patio-umbrella' || key === 'm:decoration-sprouting-star-large-planter'
        || key === 'm:furniture-bazaar-stall' || key === 'm:furniture-food-stall')) this.animated = true;
      if (flower) this.flowerShadows.update(group.mesh, range < 27);
      if (key==='m:'+DAISIES) this.basketShadows.update(group.mesh,geometry.hasAttribute('aBouquet'));
      const solid = !replacement && geometry !== group.geo && outsideFade(group.mesh, geometry, this.fade, eye);
      if (flower) {
        group.mesh.material = range >= 27 ? this.originals.get(group)! : solid
          ? (this.solidPetals ??= flowerMaterial(undefined, this.breeze))
          : (this.petals ??= flowerMaterial(this.fade, this.breeze));
      } else {
        group.mesh.material = replacement?.material ?? this.surface(key, range < 27 && geometry !== group.geo, solid);
      }
      if (group.mesh.geometry !== geometry) {
        recast ||= group.mesh.castShadow;
        group.mesh.geometry = geometry;
        group.boundsStale = true;
      }
    }
    if (this.fireCaster?.mesh !== fireMesh) {
      this.restoreFire();
      if (fireMesh) {
        this.fireCaster = {mesh:fireMesh,prior:fireMesh.customDepthMaterial};
        fireMesh.customDepthMaterial = this.fireDepth ??= hearthDepth();
      }
    }
    for (const [mesh, previous] of this.rockCasters) {
      if (groups.get(mesh.name)?.mesh === mesh && mesh.geometry === this.replacements.get(mesh.name)?.geometry) continue;
      mesh.customDepthMaterial = previous;
      this.rockCasters.delete(mesh);
    }
    if (recast) this.invalidate();
    for (const [mesh, pick] of this.pickers) {
      if (groups.get(mesh.name)?.mesh === mesh) continue;
      mesh.raycast = pick;
      this.pickers.delete(mesh);
    }
    for (const group of this.originals.keys()) {
      if (groups.get(group.mesh.name) !== group) {
        this.basketShadows.update(group.mesh,false);
        this.originals.delete(group);
      }
    }
  }

  private restoreFire(): void {
    if (this.fireCaster) this.fireCaster.mesh.customDepthMaterial = this.fireCaster.prior;
    this.fireCaster = undefined;
  }

  dispose(): void {
    this.restoreFire();
    this.fireDepth?.dispose();
    this.hearth?.dispose();
    this.lantern?.dispose();
    this.blossom?.dispose();
    this.disposed = true;
    for (const [mesh, previous] of this.rockCasters) mesh.customDepthMaterial = previous;
    this.rockCasters.clear();
    this.rockDepth?.dispose();
    for (const [mesh, pick] of this.pickers) mesh.raycast = pick;
    this.pickers.clear();
    for (const [group, mat] of this.originals) {
      this.flowerShadows.update(group.mesh,false);
      this.basketShadows.update(group.mesh,false);
      group.mesh.material = mat;
      group.mesh.geometry = group.geo;
      group.boundsStale = true;
    }
    this.originals.clear();
    for (const geo of this.detailed.values()) geo?.dispose();
    for (const mat of this.solids.values()) mat.dispose();
    this.solids.clear();
    for (const mat of this.materials.values()) mat.dispose();
    for (const replacement of this.replacements.values()) replacement?.dispose();
    this.loader?.dispose();
    this.flowerShadows.dispose();
    this.basketShadows.dispose();
    this.baskets?.dispose();
    this.solidPetals?.dispose();
    this.petals?.dispose();
    this.atlas?.dispose();
    this.detailed.clear();
    this.materials.clear();
    this.replacements.clear();
  }
}
