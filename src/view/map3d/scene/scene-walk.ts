/**
 * The walking world of the scene's map, built from what the scene draws when a walking view first
 * asks and again after an edit or a late model changed it. Nothing is built while no view asks.
 */
import * as THREE from 'three';
import type { GridState, PlacedObject } from '../../../core/model/types';
import { isCrossing } from '../../../core/model/catalog/traits';
import { getCatalogItem } from '../../../state/catalog/catalog';
import { isLarge, type WorldBox } from '../geometry/walk/scene-view-rules';
import { hasRoof, type WalkWorld } from '../geometry/walk/walk';
import type { ShapeSource, WalkShapes } from '../geometry/walk/walk-shapes';
import { walkSolidsOf, walkWorldOf } from '../geometry/walk/walk-world';
import { composeInstance, type DrawnSlot } from '../layers/object-layer';

interface SceneWalkHost {
  state(): GridState;
  drawn(id: string): Iterable<DrawnSlot>;
  boundingBox(id: string): THREE.Box3 | null;
}

/** Scratch for one drawn part's bounds. */
const part3 = new THREE.Box3();

/** One source per geometry, so a model's column grid is laid once for every place it stands. */
const sources = new WeakMap<THREE.BufferGeometry, ShapeSource>();

function sourceOf(geo: THREE.BufferGeometry): ShapeSource {
  let source = sources.get(geo);
  if (!source) {
    source = {
      positions: geo.getAttribute('position').array, index: geo.getIndex()?.array ?? null,
      box: geo.boundingBox ?? undefined,
    };
    sources.set(geo, source);
  }
  return source;
}

export class SceneWalk {
  private built: { world: WalkWorld; large: WorldBox[] } | null = null;

  private solids?: WalkShapes;
  private readonly matrix = new THREE.Matrix4();
  private readonly shapesOf = (obj: PlacedObject) =>
    Array.from(this.host.drawn(obj.id), (d) => ({ source: sourceOf(d.group.geo), matrix: composeInstance(this.matrix, d.inst).toArray() }));

  constructor(private readonly host: SceneWalkHost) {}

  /** The map or what stands on it changed: the next ask reads it again. */
  stale(): void {
    this.built = null;
    this.solids = undefined;
  }

  /** A subject close-up only needs overhead clearance. Skip hall bounds, bridge decks
   * and ground samples until a walking view asks for them. */
  roofed(x: number, z: number, y: number): boolean {
    if (this.built) return this.built.world.roofed(x, z, y);
    this.solids ??= walkSolidsOf(this.host.state(), this.shapesOf);
    return hasRoof(this.solids, x, z, y);
  }

  world(): WalkWorld {
    return this.read().world;
  }

  /** The placed objects large enough to stand between the play camera and the character. */
  largeBoxes(): readonly WorldBox[] {
    return this.read().large;
  }

  private read(): { world: WalkWorld; large: WorldBox[] } {
    if (this.built) return this.built;
    const state = this.host.state();
    const matrix = this.matrix;
    const large: WorldBox[] = [];
    for (const obj of state.objects.values()) {
      const item = getCatalogItem(obj.catalogId);
      if (!item || isCrossing(item)) continue;
      const b = this.host.boundingBox(obj.id);
      if (!b) continue;
      // The footprint the object occupies, as tall as everything it draws: a landmark's body is
      // its paving, and what stands on it is drawn as a part of its own.
      for (const d of this.host.drawn(obj.id)) {
        if (!d.group.geo.boundingBox) d.group.geo.computeBoundingBox();
        const part = part3.copy(d.group.geo.boundingBox!).applyMatrix4(composeInstance(matrix, d.inst));
        b.min.y = Math.min(b.min.y, part.min.y);
        b.max.y = Math.max(b.max.y, part.max.y);
      }
      const box = { minX: b.min.x, maxX: b.max.x, minY: b.min.y, maxY: b.max.y, minZ: b.min.z, maxZ: b.max.z };
      if (isLarge(box)) large.push(box);
    }
    const world = walkWorldOf(state, this.shapesOf, large, this.solids);
    this.solids = undefined;
    this.built = { world, large };
    return this.built;
  }
}
