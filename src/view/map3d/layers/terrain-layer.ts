/**
 * The terrain as per-chunk meshes, rebuilt chunk by chunk when cells change, and the sea frame
 * around the map. Chunks are independent scene objects, so an edit costs only its dirty ring and
 * three's per-mesh frustum culling applies chunk-wise.
 */
import * as THREE from 'three';
import type { GridState, MapTemplate, PlacedObject } from '../../../core/model/types';
import { BUCKET_SIZE, bucketCounts } from '../../../core/grid/buckets';
import { chunkKey } from '../../../core/grid/rect';
import { chunkNumberCells, setNumberLabelStyle, drawNumberLabel, NUMERAL_LOOK } from '../../shared/terrain/number-cells';
import { buildChunkTerrain } from '../geometry/terrain/terrain-geometry';
import { buildSeaFrame } from '../geometry/terrain/terrain-ground';
import { chunkNumberQuads } from '../geometry/terrain/passive-geometry';
import type { MeshData } from '../geometry/types';
import type { FallSheet } from '../geometry/terrain/terrain-water';
import { StairSeats } from '../geometry/terrain/stair-seats';
import { CoastField } from '../water/coast';
import { fallField, specializeFreshWater, waterField } from '../water/fields';
import { waterControls, type WaterOptions } from '../water/material';
import { impactCentres, updateWakes, type WakeBucket } from '../water/wake';
import { splashGeometry, splashMaterial } from '../water/splash';
import { groundControls, slabSummit, type TerrainOptions } from '../draw/ground-material';
import { previewMaterial } from '../draw/preview-material';
import { WATER_OPACITY } from '../draw/palette';
import { softenSeaEdge } from '../draw/sea-edge';
import { trimTerrain } from '../draw/terrain-range';
import { drawLevelSheet } from '../draw/level-sheet';
import { toGeometry } from '../draw/mesh-upload';
import { UNDER_RANK, WATER_RANK, applyFacingRank } from '../draw/depth-rank';
import { addGridOverlay, addLabelFade, type GridUniforms } from '../draw/grid-drape';

/** One terrain chunk's live scene objects. */
interface TerrainChunk extends WakeBucket {
  meshes: THREE.Mesh[];
  geometries: THREE.BufferGeometry[];
  wet: boolean;
  numbers: { mesh: THREE.Mesh; tex: THREE.CanvasTexture } | null;
}

/** What the chunks read from the scene that holds them. */
interface TerrainChunksHost {
  readonly scene: THREE.Scene;
  /** The state the mesher consumes: the live map, or its peel view while layers are hidden. */
  meshState(): GridState;
  hiddenLayers(): ReadonlySet<number>;
  /** Whether the layer-number labels are drawn. */
  numbersShown(): boolean;
  readonly gridUniforms: GridUniforms;
}

export class TerrainLayer3D {
  readonly opaqueMat: THREE.MeshLambertMaterial;
  readonly wetMat: THREE.MeshLambertMaterial;
  /** The ground under raised water: unlit, so a bank under the surface never goes dark, and without the grid.
   *  It lies in the plane of the lit wall it covers and shows over it by its rank. */
  private readonly underMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  /** Chunk keys an edit dirtied; `flush` remeshes them. */
  readonly dirty = new Set<string>();
  private readonly chunks = new Map<string, TerrainChunk>();
  private outerWater: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> | null = null;
  private readonly restore: (() => void)[] = [];
  private fallMat: THREE.MeshLambertMaterial | null = null;
  private wetChunks = 0;
  private readonly disposables: { dispose(): void }[] = [];

  constructor(private readonly host: TerrainChunksHost) {
    this.opaqueMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    this.wetMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: WATER_OPACITY, side: THREE.DoubleSide });
    this.underMat.onBeforeCompile = (shader) => applyFacingRank(shader, UNDER_RANK, true);
  }

  /** Drapes the reference grid onto both terrain materials. */
  drape(): void {
    addGridOverlay(this.opaqueMat, this.host.gridUniforms);
    addGridOverlay(this.wetMat, this.host.gridUniforms, WATER_RANK);
  }

  /** Meshes every chunk of `state`, then the sea frame around it. */
  buildAll(state: GridState): void {
    const { cols: chunksX, rows: chunksY } = bucketCounts(state.template.width, state.template.height);
    for (let cy = 0; cy < chunksY; cy++) {
      for (let cx = 0; cx < chunksX; cx++) this.rebuildChunk(cx, cy);
    }
    if (this.fallMat) updateWakes(state,this.chunks);
    const sea = buildSeaFrame(state);
    for (const [data, baseMaterial] of [[sea.ground, this.opaqueMat], [sea.water, this.wetMat]] as const) {
      if (!data.positions.length) continue;
      const material = baseMaterial.clone();
      addGridOverlay(material, this.host.gridUniforms, baseMaterial === this.wetMat ? WATER_RANK : 0);
      softenSeaEdge(material, state.template);
      const geometry = toGeometry(data, 'sea frame');
      if (baseMaterial === this.wetMat) waterField(geometry);
      this.disposables.push(geometry, material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = baseMaterial === this.opaqueMat;
      if (baseMaterial === this.wetMat) {
        this.outerWater = mesh;
        // The outer ocean shares one large sphere even for an inland view. Test each strip.
        const strips: THREE.Box3[] = [];
        for (let i = 0; i < data.positions.length; i += 12) {
          strips.push(new THREE.Box3().setFromArray(data.positions.slice(i, i + 12)));
        }
        const frustum = new THREE.Frustum(), view = new THREE.Matrix4();
        mesh.onBeforeRender = (_renderer, _scene, camera) => {
          if (!this.fallMat || this.wetDrawn) return;
          frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
          this.wetDrawn = strips.some(box => frustum.intersectsBox(box));
        };
        drawLevelSheet(mesh, () => !!this.fallMat);
      }
      // Draw the fading seabed before water chunks blend and write their depth.
      if (baseMaterial === this.opaqueMat) mesh.renderOrder = -1;
      this.host.scene.add(mesh);
    }
  }

  get hasWater(): boolean {
    return this.wetChunks > 0 || !!this.outerWater;
  }

  private coast: CoastField | null = null;
  private inland: THREE.MeshLambertMaterial | null = null;
  // Keep a single material and draw order for all coastal land. Geometry
  // is immutable until its chunk is rebuilt. A zone edit can reclassify
  // an unchanged inland cliff as a coastal receiver, or vice versa.
  private readonly slab = new WeakSet<THREE.BufferGeometry>();
  private readonly coastalCuts = new Set<string>();
  private selectCoastProgram?: (slabOnly: boolean) => void;
  private splash: THREE.ShaderMaterial | null = null;
  private readonly waterFlags = new THREE.Vector4(1, 1, 1, 1);

  private wetDrawn = false;
  private fallDrawn = false;
  private markWater = (): void => { this.wetDrawn = true; };
  private markFall = (): void => { this.fallDrawn = true; };

  get waterAnimated(): boolean {
    const { x, y, z } = this.waterFlags;
    return !!this.fallMat && !!y && !!((x && this.wetDrawn) || (z && this.fallDrawn));
  }

  setWaterOptions({ water = true, dynamic = true, waterfall = true, reflections = true }: WaterOptions): void {
    if (this.fallMat && !!this.waterFlags.z !== waterfall) this.dirtyAll(this.host.meshState().template);
    this.waterFlags.set(Number(water), Number(dynamic), Number(waterfall), Number(reflections));
    this.syncWaterFlags();
  }

  private syncWaterFlags(): void {
    waterControls(this.wetMat).value.copy(this.waterFlags);
    if (this.fallMat) waterControls(this.fallMat).value.copy(this.waterFlags);
    if (this.outerWater) waterControls(this.outerWater.material).value.copy(this.waterFlags);
  }

  private readonly seats = new StairSeats();
  private stepRevision = -1;

  /** Called before snapshotting the dirty set. Never scan the map, including
   * during camera moves, and recheck support only on edits or profile changes. */
  prepareSteps(stairs: ReadonlyMap<string,PlacedObject>, revision: number): void {
    if (this.stepRevision === revision && !this.dirty.size) return;
    this.stepRevision = revision;
    this.seats.update(this.host.meshState(), this.fallMat ? stairs.values() : [], this.host.hiddenLayers(), this.dirty);
  }

  private bevel = true;

  setTerrainOptions({ bevel = true, turf = true, texture = true }: TerrainOptions): void {
    groundControls(this.opaqueMat).value.set(Number(turf), Number(texture));
    if (this.bevel !== bevel && this.fallMat) this.dirtyAll(this.host.meshState().template);
    this.bevel = bevel;
  }

  setPreview(enabled: boolean, time: THREE.IUniform<number>): void {
    if (enabled === !!this.fallMat) return;
    if (enabled) {
      this.fallMat = this.wetMat.clone();
      this.syncWaterFlags();
      this.splash = splashMaterial(time, waterControls(this.fallMat));
      addGridOverlay(this.fallMat, this.host.gridUniforms, WATER_RANK);
      this.restore.push(previewMaterial(this.fallMat, 'fall', time),
        previewMaterial(this.opaqueMat, 'ground', time), previewMaterial(this.wetMat, 'water', time));
      // Retain the same grid, shadow filter, original colours and terrain
      // lighting on inland chunks, without compiling surf into that program.
      this.inland = this.opaqueMat.clone();
      addGridOverlay(this.inland, this.host.gridUniforms);
      groundControls(this.inland).value = groundControls(this.opaqueMat).value;
      this.restore.push(previewMaterial(this.inland, 'ground', time));
      this.coast = new CoastField(this.host.meshState());
      this.coast.bind(this.opaqueMat, false, this.waterFlags);
      this.coast.bind(this.wetMat, true);
      // Both programs bind exactly the same live uniforms. Three includes
      // defines in its program key, so toggling the last cut can reuse an
      // already cached shader without changing the material or its ID.
      const full = this.opaqueMat.defines, slab = { ...full, HQ_COAST_SLAB: 1 };
      this.selectCoastProgram = slabOnly => {
        const selected = slabOnly ? slab : full;
        if (this.opaqueMat.defines === selected) return;
        this.opaqueMat.defines = selected;
        this.opaqueMat.needsUpdate = true;
      };
      this.restore.push(() => {
        this.opaqueMat.defines = full;
        this.coastalCuts.clear();
        this.selectCoastProgram = undefined;
      });
      if (this.outerWater) {
        // Depth-based outlines must see one continuous surface across the saved grid edge.
        // Keep the fading seabed depthless and discard the invisible rim of the water.
        const frame = this.outerWater, mat = frame.material;
        const { depthWrite, alphaTest } = mat;
        const receiveShadow = frame.receiveShadow;
        const original = frame.geometry;
        const aligned = toGeometry(buildSeaFrame(this.host.meshState(), true).water, 'preview sea frame');
        waterField(aligned);
        frame.geometry = aligned;
        frame.receiveShadow = true;
        mat.depthWrite = this.wetMat.depthWrite;
        mat.alphaTest = 1 / 255;
        this.restore.push(trimTerrain(frame), previewMaterial(mat, 'ocean', time), () => {
          frame.geometry = original;
          aligned.dispose();
          frame.receiveShadow = receiveShadow;
          mat.depthWrite = depthWrite;
          mat.alphaTest = alphaTest;
        });
        this.coast.bind(mat, true);
      }
    } else this.releasePreview();
    this.dirtyAll(this.host.meshState().template);
  }

  private releasePreview(): void {
    for (const stop of this.restore.splice(0)) stop();
    // previewMaterial disposes the temporary program during restoration.
    this.inland = null;
    this.coast?.dispose();
    this.coast = null;
    this.splash?.dispose();
    this.splash = null;
    this.fallMat?.dispose();
    this.fallMat = null;
  }

  dirtyAll(template: MapTemplate): void {
    const { cols, rows } = bucketCounts(template.width, template.height);
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) this.dirty.add(chunkKey(cx, cy));
    }
  }

  /** Remeshes every dirtied chunk; returns whether there were any. */
  flush(): boolean {
    this.wetDrawn = false;
    this.fallDrawn = false;
    if (this.dirty.size === 0) return false;
    for (const key of this.dirty) {
      const [cx, cy] = key.split(',').map(Number);
      this.rebuildChunk(cx!, cy!);
    }
    if (this.fallMat) updateWakes(this.host.meshState(),this.chunks,this.dirty);
    if (this.coast && this.inland) {
      // Edits to nearby zones can move the filtered shoreline across a
      // bucket boundary without remeshing the receiving chunk. Re-evaluate
      // existing batches only when the shared distance texture changed.
      const version = this.coast.texture.version;
      this.coast.flush();
      const reclassify = version !== this.coast.texture.version;
      if (reclassify) this.coastalCuts.clear();
      const affected = reclassify ? this.chunks.keys() : this.dirty;
      for (const key of affected) {
        this.coastalCuts.delete(key);
        const chunk = this.chunks.get(key);
        if (!chunk) continue;
        for (const mesh of chunk.meshes) {
          if (mesh.material !== this.opaqueMat && mesh.material !== this.inland) continue;
          const g = mesh.geometry;
          if (!g.boundingBox) g.computeBoundingBox();
          mesh.material = g.boundingBox && this.coast.inland(g.boundingBox) ? this.inland : this.opaqueMat;
          if (mesh.material === this.opaqueMat && !this.slab.has(g)) this.coastalCuts.add(key);
        }
      }
      this.selectCoastProgram?.(this.coastalCuts.size === 0);
    }
    this.dirty.clear();
    return true;
  }

  dispose(): void {
    this.releasePreview();
    for (const chunk of this.chunks.values()) {
      if (chunk.numbers) {
        (chunk.numbers.mesh.material as THREE.Material).dispose();
        chunk.numbers.tex.dispose();
      }
      for (const geo of chunk.geometries) geo.dispose();
    }
    this.chunks.clear();
    this.opaqueMat.dispose();
    this.wetMat.dispose();
    this.underMat.dispose();
    for (const d of this.disposables) d.dispose();
  }

  /** (Re)meshes one terrain chunk from the mesh state, replacing its previous meshes. */
  private rebuildChunk(cx: number, cy: number): void {
    const { scene } = this.host;
    const key = chunkKey(cx, cy);
    const prev = this.chunks.get(key);
    if (prev) {
      for (const mesh of prev.meshes) scene.remove(mesh);
      if (prev.numbers) {
        scene.remove(prev.numbers.mesh);
        (prev.numbers.mesh.material as THREE.Material).dispose();
        prev.numbers.tex.dispose();
      }
      for (const geo of prev.geometries) geo.dispose();
      if (prev.wet) this.wetChunks--;
      this.chunks.delete(key);
    }
    const state = this.host.meshState();
    this.coast?.updateBucket(state, cx, cy);
    const sheets: FallSheet[] = [];
    const onFall = this.fallMat && this.waterFlags.z ? (sheet: FallSheet) => sheets.push(sheet) : undefined;
    const { solid, ground, water, fall, under } = buildChunkTerrain(state, cx, cy, !!this.fallMat && this.bevel, !!this.fallMat, onFall);
    if (this.fallMat) this.seats.apply(solid,key);
    const wet = water.positions.length + fall.positions.length > 0;
    if (wet) this.wetChunks++;
    const entry: TerrainChunk = { wet, meshes: [], geometries: [], numbers: null };
    const addOpaque = (data: MeshData) => {
      if (!data.positions.length) return;
      const geo = toGeometry(data, import.meta.env.DEV ? `terrain chunk ${cx},${cy}` : '');
      const mesh = new THREE.Mesh(geo, this.opaqueMat);
      // Let solid roofs, trunks and foliage populate depth first. HQ turf
      // is expensive to shade underneath them. The transparent queue still
      // follows all opaque chunks, including the depth-ranked water bed.
      if (this.fallMat) {
        if (data === ground && slabSummit(geo)) this.slab.add(geo);
        mesh.renderOrder = 1;
        trimTerrain(mesh, true);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      entry.meshes.push(mesh);
      entry.geometries.push(geo);
    };
    addOpaque(solid);
    addOpaque(ground);
    if (under.positions.length) {
      const geo = toGeometry(under, import.meta.env.DEV ? `under water chunk ${cx},${cy}` : '');
      const mesh = new THREE.Mesh(geo, this.underMat);
      scene.add(mesh);
      entry.meshes.push(mesh);
      entry.geometries.push(geo);
    }
    if (water.positions.length) {
      // The transparent surface only receives the opaque bank and bridge shadows in HQ.
      const geo = toGeometry(water, import.meta.env.DEV ? `water chunk ${cx},${cy}` : '');
      if (this.fallMat) {
        waterField(geo, state);
        entry.pool = geo;
      }
      const mesh = new THREE.Mesh(geo, this.wetMat);
      mesh.receiveShadow = !!this.fallMat;
      if (this.fallMat) {
        mesh.onBeforeRender = this.markWater;
        const enabled = () => !!this.fallMat;
        drawLevelSheet(mesh, enabled);
        specializeFreshWater(mesh, enabled);
        trimTerrain(mesh, true);
      }
      scene.add(mesh);
      entry.meshes.push(mesh);
      entry.geometries.push(geo);
    }
    if (fall.positions.length) {
      // Waterfalls' sheets, apart from the still water so a ghost can lift them alone.
      const geo = toGeometry(fall, import.meta.env.DEV ? `waterfall chunk ${cx},${cy}` : '');
      if (this.fallMat) fallField(geo, sheets);
      const mesh = new THREE.Mesh(geo, this.fallMat ?? this.wetMat);
      if (this.fallMat) mesh.onBeforeRender = this.markFall;
      scene.add(mesh);
      entry.meshes.push(mesh);
      entry.geometries.push(geo);
    }
    if (sheets.length && this.splash) {
      entry.impacts = impactCentres(sheets);
      const geo = splashGeometry(sheets);
      const mesh = new THREE.Mesh(geo, this.splash);
      mesh.renderOrder = 1;
      scene.add(mesh);
      entry.meshes.push(mesh);
      entry.geometries.push(geo);
    }
    this.attachNumbers(entry, cx, cy);
    if (entry.meshes.length || entry.numbers) this.chunks.set(key, entry);
  }

  /** The chunk's layer-number quads, rebuilt with it so they always drape the current surface.
   *  Built only while their setting is on; a toggle marks every chunk dirty. */
  private attachNumbers(entry: TerrainChunk, cx: number, cy: number): void {
    if (!this.host.numbersShown()) return;
    const quads = chunkNumberQuads(this.host.meshState(), cx, cy, this.host.hiddenLayers());
    if (!quads.positions.length) return;
    const canvas = this.paintNumberAtlas(cx, cy);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(quads.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(quads.uvs, 2));
    geo.setIndex(quads.index);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    addLabelFade(mat, this.host.gridUniforms.uGridPixelRatio); // smooth density LOD, the same window the draped grid fades on
    const mesh = new THREE.Mesh(geo, mat);
    this.host.scene.add(mesh);
    entry.numbers = { mesh, tex };
    entry.geometries.push(geo);
  }

  /** The chunk's label atlas: each cell's elevation drawn into its own slot, mirroring the 2D
   *  number raster's look (bold white on a dark outline). */
  private paintNumberAtlas(cx: number, cy: number): HTMLCanvasElement {
    // One 64px slot per cell — the label repeats the 2D raster exactly: bold
    // 14px monospace, bottom-left corner, white over a black outline.
    const SLOT = 64;
    const canvas = document.createElement('canvas');
    canvas.width = BUCKET_SIZE * SLOT;
    canvas.height = BUCKET_SIZE * SLOT;
    const ctx2d = canvas.getContext('2d')!;
    setNumberLabelStyle(ctx2d);
    for (const { x, y, label } of chunkNumberCells(this.host.meshState(), cx, cy, this.host.hiddenLayers())) {
      const px = (x - cx * BUCKET_SIZE) * SLOT + NUMERAL_LOOK.inset;
      const py = (y - cy * BUCKET_SIZE) * SLOT + SLOT - NUMERAL_LOOK.inset;
      drawNumberLabel(ctx2d, label, px, py);
    }
    return canvas;
  }
}
