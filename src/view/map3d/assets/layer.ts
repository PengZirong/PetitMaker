import { catalogPaint, sameCatalogFaces } from '../draw/catalog-paint';
import { CatalogLighting } from './catalog-light';
import { coastDetailRange } from './coast-detail';
import { indexCorners } from './corner-index';
import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';
import { outsideFade } from '../draw/solid-range';
import { ensureFadeRadius, solidSphereMaterial, type ProximityFade } from '../draw/proximity-fade';
import { groupModelGeometry } from '../models/build-model';
import { flowerGeometry, flowerMaterial, FlowerShadows, gardenFlower } from './flowers';
import { campMaterial, hearthDepth } from './camp-material';
import { blossomKey, bonfireKey, campCraft, marketStall, outingCraft } from './outings';
import { basketMaterial, poseBasket } from './basket';
import { DAISIES, gardenCraft } from './garden-craft';
import { districtLandmark } from './district';
import { stockLight } from './stock-light';
import { detailedModel, structuralGroup } from './craft';
import { finishAtlas, finishMaterial, surfaceOf, type Surface } from './finish';
import type { createLoader, Replacement } from './gltf';

const library = import.meta.glob<string>('./library/*.{gltf,glb}', { query: '?url', import: 'default' });

type SurfaceMaterial = THREE.Material | THREE.Material[];

interface Binding {
  mesh: THREE.InstancedMesh;
  source: SurfaceMaterial;
  applied: SurfaceMaterial;
}

// A live editor override can arrive between update and dispose.
function restoreBinding(binding: Binding): void {
  if (binding.mesh.material === binding.applied) binding.mesh.material = binding.source;
}

/** Preview-owned variants. Original groups, including joined shapes, keep their placement and
 * ownership. A missing, loading or failed external model continues to use the local catalog. */
export class AssetLayer {
  private stock = new Map<string,{source:THREE.Material; material:THREE.Material}>();
  private illuminate(key:string, source:THREE.Material | THREE.Material[]) {
    const cache = this.stock.get(key);
    if (cache?.source === source && catalogPaint(source) && sameCatalogFaces(source,cache.material)) {
      return cache.material;
    }
    if (cache) {
      cache.material.dispose();
      this.stock.delete(key);
    }
    if (Array.isArray(source)) return this.catalogLight.material(key,source);
    const material = stockLight(key,source,this.breeze);
    if (material === source || Array.isArray(material)) return this.catalogLight.material(key,source);
    this.stock.set(key,{source, material});
    return material;
  }

  private catalogSolids = new Map<string,{lit:THREE.Material; solid:THREE.Material}>();

  // Check every live placement before VisibleModels reorders the draw
  // prefix. A single nearby fade group keeps the regular material.
  private catalogOutsideFade(group: InstanceGroup, eye?: THREE.Vector3): boolean {
    if (!eye || !Number.isFinite(eye.x + eye.y + eye.z)) return false;
    return outsideFade(group.mesh, group.geo, this.fade, eye);
  }

  private catalogMaterial(key: string, group: InstanceGroup,
    source: THREE.Material | THREE.Material[], eye?: THREE.Vector3): THREE.Material | THREE.Material[] {
    const lit = this.illuminate(key,source);
    const cached = this.catalogSolids.get(key);
    if (cached && cached.lit !== lit) {
      cached.solid.dispose();
      this.catalogSolids.delete(key);
    }
    // A bridge switches its cloned shader to box distance. Its stock
    // aObjFade sphere is not the test being performed on the GPU.
    if (lit === source || Array.isArray(source) || Array.isArray(lit) ||
        !group.isModel || key.startsWith('m:bridge-') || key.startsWith('m:ramp-') ||
        !this.catalogOutsideFade(group,eye)) return lit;
    if (cached?.lit === lit) return cached.solid;
    const solid = solidSphereMaterial(source,lit,this.fade);
    if (!solid) return lit;
    this.catalogSolids.set(key,{lit,solid});
    return solid;
  }

  private originals = new Map<InstanceGroup, Binding>();

  private bind(group: InstanceGroup, binding: Binding | undefined, source: SurfaceMaterial, applied: SurfaceMaterial): void {
    const mesh = group.mesh;
    if (binding) {
      if (binding.mesh === mesh && binding.source === source && binding.applied === applied && mesh.material === applied) return;
      if (binding.mesh !== mesh) restoreBinding(binding);
      binding.mesh = mesh;
      binding.source = source;
      binding.applied = applied;
    } else {
      this.originals.set(group,{mesh,source,applied});
    }
    mesh.material = applied;
  }

  private catalogLight = new CatalogLighting();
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
    if (!/^m:[a-z0-9-]+$/.test(key)) return null;
    if (this.replacements.has(key)) return this.replacements.get(key) ?? null;
    this.replacements.set(key, null);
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
  update(groups: ReadonlyMap<string, InstanceGroup>, distance: number, eye?: THREE.Vector3, fov = 55, remodel = false): void {
    // Compare projected sizes, bounded to avoid promoting the entire map for
    // very long lenses. Lite never supplies an eye inside this range.
    const lensScale = THREE.MathUtils.clamp(Math.tan(fov * Math.PI / 360) / Math.tan(55 * Math.PI / 360), .69, 1.18);
    let recast = false;
    let fireMesh: THREE.Mesh | undefined;
    this.animated = false;
    for (const [key, group] of groups) {
      // Restore stock geometry, shadows and picking, including when a group is
      // culled. Light only the original surfaces of full-quality visible groups.
      const flower = gardenFlower(key);
      if (!flower && !structuralGroup(key)) continue;
      // A grown instance buffer has a fresh mesh. A live replacement
      // on the same mesh also becomes the new source for this group.
      const {mesh} = group;
      const binding = this.originals.get(group);
      const original = binding?.mesh === mesh && mesh.material === binding.applied
        ? binding.source : mesh.material;
      // Even a locally generated LOD can change slat counts, open a tent
      // or omit authored petals. Restrict every variant to explicit opt-in.
      if (!remodel) {
        if (mesh.geometry !== group.geo) {
          recast ||= mesh.castShadow;
          mesh.geometry = group.geo;
          group.boundsStale = true;
        }
        const pick = this.pickers.get(mesh);
        if (pick) {
          mesh.raycast = pick;
          this.pickers.delete(mesh);
        }
        if (flower) this.flowerShadows.update(mesh,false);
        if (key==='m:'+DAISIES) this.basketShadows.update(mesh,false);
        const lit = mesh.count && distance < 86 ? this.catalogMaterial(key,group,original,eye) : original;
        if (lit !== original) {
          this.bind(group,binding,original,lit);
          if (key === bonfireKey && this.breeze.value.y) this.animated = true;
        } else if (binding) {
          restoreBinding(binding);
          this.originals.delete(group);
        }
        continue;
      }
      if (!group.mesh.count) continue;
      let range = distance;
      if (eye && distance < 64) {
        let squared = Infinity;
        for (const inst of group.instances) {
          if (!inst) continue;
          squared = Math.min(squared, (eye.x - inst.x) ** 2 + (eye.y - inst.y) ** 2 + (eye.z - inst.z) ** 2);
        }
        if (Number.isFinite(squared)) range = Math.sqrt(squared) * lensScale;
      }
      const replacement = remodel && !flower && range < 40 ? this.replacement(key, group.geo) : null;
      let geometry = group.geo;
      if (replacement) geometry = replacement.geometry;
      // Keep the three- to four-cell village facades and the 20-cell
      // pier readable after single-cell furniture drops its fine trim.
      else if (range < (key === 'm:facility-station' ? 86 : districtLandmark(key) ? 49 : 27)) {
        const boundary = flower ? 11.5 : coastDetailRange(key);
        const compact = boundary !== undefined && range > boundary;
        // Empty counters and optional displays must not share cached geometry.
        const cacheKey = key + (compact ? '|middle' : '') + (remodel && marketStall(key) ? '|display' : '');
        if (!this.detailed.has(cacheKey)) {
          const model = flower ? flowerGeometry(key, compact) : detailedModel(key, compact, remodel);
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
      if (key === bonfireKey && !replacement && range < 27 && geometry !== group.geo) fireMesh = group.mesh;
      if (this.breeze.value.y && range < 27 && (flower || group.mesh === fireMesh
        || key === 'm:decoration-green-street-patio-umbrella' || key === 'm:decoration-sprouting-star-large-planter'
        || key === 'm:furniture-bazaar-stall' || key === 'm:furniture-food-stall')) this.animated = true;
      if (flower) this.flowerShadows.update(group.mesh, range < 27);
      if (key==='m:'+DAISIES) this.basketShadows.update(group.mesh,geometry.hasAttribute('aBouquet'));
      const solid = !replacement && geometry !== group.geo && outsideFade(group.mesh, geometry, this.fade, eye);
      if (flower) {
        this.bind(group,binding,original,range >= 27 ? original : solid
          ? (this.solidPetals ??= flowerMaterial(undefined, this.breeze))
          : (this.petals ??= flowerMaterial(this.fade, this.breeze)));
      } else {
        this.bind(group,binding,original,replacement?.material ?? this.surface(key, range < 27 && geometry !== group.geo, solid));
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
    if (recast) this.invalidate();
    for (const [mesh, pick] of this.pickers) {
      if (groups.get(mesh.name)?.mesh === mesh) continue;
      mesh.raycast = pick;
      this.pickers.delete(mesh);
    }
    for (const group of this.originals.keys()) {
      if (groups.get(group.mesh.name) !== group) {
        const binding = this.originals.get(group)!;
        restoreBinding(binding);
        this.flowerShadows.update(binding.mesh,false);
        this.basketShadows.update(binding.mesh,false);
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
    for (const [mesh, pick] of this.pickers) mesh.raycast = pick;
    this.pickers.clear();
    for (const [group, binding] of this.originals) {
      this.flowerShadows.update(binding.mesh,false);
      this.basketShadows.update(binding.mesh,false);
      restoreBinding(binding);
      if (binding.mesh !== group.mesh) continue;
      group.mesh.geometry = group.geo;
      group.boundsStale = true;
    }
    this.originals.clear();
    for (const {solid} of this.catalogSolids.values()) solid.dispose();
    this.catalogSolids.clear();
    this.catalogLight.dispose();
    for (const {material} of this.stock.values()) material.dispose();
    this.stock.clear();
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
