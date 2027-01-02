/**
 * MapRenderer3D, the 3D view's WebGL scene. Builds a three.js scene from a GridState snapshot through
 * its parts (terrain chunks, road surfaces, object instances and their tweens, waterfall arrows,
 * notes and the legend), drives a render-on-demand loop (renders only while something moves or
 * the controls settle), and disposes everything on teardown.
 */
import { addProximityFade, createProximityFade } from '../draw/proximity-fade';
import { VisibleModels } from '../layers/visible-models';
import { ContactLayer } from '../lighting/contact';
import { AssetLayer } from '../assets/layer';
import { VegetationLayer, type VegetationOptions } from '../vegetation/layer';
import { LiteFrameBudget } from './lite-frame-budget';
import { viewportRect } from '../../../platform/device/viewport/viewport-space';
import { IS_LITE } from '../../../platform/build/edition';
import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { GridState } from '../../../core/model/types';
import { watchContextLoss } from '../../shared/gl/context-loss';
import { glQuality, canIncreaseRenderScale, type GlQuality } from '../../../platform/device/device-quality';
import { resolveHistoryFlash } from '../../shared/overlay/error-flash';
import { hideLoupe, loupeFramePainted, releaseLoupeSource, showLoupe, type LoupeSource } from '../../shared/overlay/loupe';
import { waterInLine } from '../geometry/terrain/chunk-dirty';
import { dirtyChunksFor } from '../../shared/terrain/chunk-dirty';
import { visibilityView } from '../geometry/terrain/visibility-view';
import { pickSurface, surfaceHeightAt } from '../geometry/terrain/pick';
import { onReducedMotionChange, isMotionReduced } from '../../../platform/channels/motion-state';
import { OverlayLayer3D } from '../layers/overlay-layer';
import type { AnnotationLayer3DOpts } from '../layers/annotation-layer';
import type { AnnotationsState } from '../../../core/model/annotation/annotations';
import { Projection3D } from '../camera/projection';
import { screenRay } from '../camera/screen-ray';
import type { ActiveView, GhostPrior, ScreenBox, ViewCamera, GroupRotation } from '../../../tools/pointer/runtime';
import { scratchWithTerrain } from '../../../core/model/grid-model';
import { cellsAffectedByLayerToggle, changedLayers, hiddenSetFrom } from '../../shared/terrain/layer-visibility';
import type { PassiveOverlays, ViewSettingsTarget } from '../../shared/viewport/view-settings';
import type { EventBus } from '../../../core/commands/event-bus';
import type { EditorEvents } from '../../../state/editing/events';
import { leaseModelCaches } from '../models/cache-lease';
import { loadMapModels } from '../models/registry';
import type { PreviewCamera } from '../../../state/display/preview-camera';
import type { CameraAngle, SeenView, WorldPoint } from '../../../state/display/view-camera';
import { fenceJoins } from '../../../state/objects/fence-joins';
import { islandBounds } from '../camera/controls';
import { SceneCamera, maxHeight } from '../camera/scene-camera';
import { photoLanding, type PhotoLanding } from '../camera/photo-landing';
import { frontLens, subjectLens, subjectVisible } from '../camera/subject-lens';
import { trailLanding } from '../camera/trail-landing';
import { roadLookup } from '../../../state/objects/object-index';
import { streetLens } from '../camera/street-lens';
import { SceneViews } from '../camera/scene-views';
import type { SceneView } from '../../../state/display/scene-view';
import { SceneWalk } from './scene-walk';
import { SceneCapture } from './scene-capture';
import { SceneNotes } from './scene-notes';
import { ObjectPreviews } from './object-previews';
import { anchorMiddle } from '../geometry/walk/walk-world';
import { layerToY, mapCenterOffset } from '../geometry/coords';
import { alignGridUniforms, createGridUniforms } from '../draw/grid-drape';
import { GridShift } from '../../shared/grid/grid-shift';
import { LabelLayer3D } from '../layers/label-layer';
import { ObjectLayer3D } from '../layers/object-layer';
import { ObjectMotion } from '../layers/object-motion';
import { StagedArrival, arrivalSteps, stagedWithoutTerrain } from '../../shared/motion/staged-arrival';
import { RoadSurfaces3D } from '../layers/road-surfaces';
import { TerrainLayer3D } from '../layers/terrain-layer';
import { WaterfallArrows } from '../layers/waterfall-arrows';
import { previewMaterial } from '../draw/preview-material';
import { defaultProfile, type RenderProfile } from '../../../state/display/render-profile';
import { reefs } from '../atmosphere/reefs';
import { aimSky, particles } from '../atmosphere/weather';
import { sceneStyle } from '../draw/preview-material';
import { closestOrbitDistance } from '../camera/camera-pose';
import { hazeRange } from '../render-profiles/daylight';
import { HORIZON, previewDaylight, addLights, setupShadows, skyBackground } from './environment';
import { Presenter } from './presenter';
import { DirtyFlags, FrameLoop, MOVE_WINDOW_FRAMES, listenAll } from '../../shared/viewport/frame-loop';
import { ELEVATION_MAX, TERRAIN_GRID } from '../../../core/game/profile';
import { tallestModel } from '../models/build-model';
import { cellsOn } from '../../../core/grid/grid-convert';
import { cellSet } from '../../../core/grid/grids';

/** World units the ceiling keeps over the tallest thing: overlay marks, labels, a body without a
 *  model carried over the highest ground and a landing object's overshoot. */
const CEILING_ROOM = 3;

export class MapRenderer3D implements ViewSettingsTarget {
  // three numbers objects and materials as they are created, and equal-depth draws break their ties
  // on those numbers, so the parts are created in a fixed order: the field initialisers in
  // declaration order, then the constructor body, whose `buildTerrain` creates the terrain and the
  // roads after the instances, the motion and the legend.
  private scene = new THREE.Scene();
  private releaseModelCaches = leaseModelCaches();
  private arrows = new WaterfallArrows();
  /** The plan notes: asks arrive through `setAnnotations` and re-drape with the terrain flush. */
  private readonly notes = new SceneNotes({ state: () => this.meshState(), requestRender: () => this.requestRender() });
  private presenter: Presenter;
  /** The presenter's renderer and the camera's own handles, read by the capture and model rigs. */
  private renderer: THREE.WebGLRenderer;
  /** The canvas as the magnifier's source. The drawing buffer is not preserved, so a loupe that
   *  needs pixels asks for a frame and reads it in the task that drew it. */
  private readonly loupeSource: LoupeSource;
  private cam: SceneCamera;
  /** The pictures taken of this scene's frame. */
  private readonly shots: SceneCapture;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private disposables: { dispose(): void }[] = [];
  private sun: THREE.DirectionalLight;
  private sharedMat: THREE.MeshLambertMaterial;
  private modelMat: THREE.MeshLambertMaterial;
  private gridUniforms = createGridUniforms();
  private passive: PassiveOverlays = { grid: null, numbers: false, chunks: false };
  /** Where the draped cell lines stand, gliding when the shown grid changes. */
  private readonly gridShift = new GridShift();
  private terrain!: TerrainLayer3D;
  private roads!: RoadSurfaces3D;
  private instances: ObjectLayer3D;
  private visibleModels = new VisibleModels();
  private motion: ObjectMotion;
  /** What the tool overlay shows of objects away from where the map holds them. */
  private readonly previews: ObjectPreviews;
  private legend: LabelLayer3D;
  private hiddenLayers: ReadonlySet<number> = new Set();
  /** Object edits arrived while the scene was paused: the deltas were skipped, so the instanced
   *  set no longer matches the map and `resume()` rebuilds it whole (see `resetObjects`). */
  private objectsStale = false;
  /** Work that landed at once and is still arriving on screen. */
  private readonly arrival = new StagedArrival();
  private viewCache: GridState | null = null;
  /** The live map's highest ground in world units, or null once an edit may have moved it. */
  private groundTop: number | null = null;
  /** The map with a turning placement's cells as they stood before it, while the turn plays. */
  private turnHold: GridState | null = null;
  private overlayLayer: OverlayLayer3D | null = null;
  private editorView: ActiveView | null = null;
  private bus: EventBus<EditorEvents> | null = null;
  /**
   * Whole-map work an object edit owes, run once per rendered frame: the road surfaces and the
   * icon-colour refinement each scan every object, and one dab fires several objects-changed
   * events. The chrome nudge emits `viewport-changed`, which the pointer machine answers at once
   * with a re-sample (a heightfield ray-march in 3D), so it is owed per frame, never per object.
   */
  private objectDirty = new DirtyFlags<'roads' | 'icons' | 'chrome'>([
    ['roads', () => this.roads.rebuild()],
    ['icons', () => this.instances.refineIconColors()],
    ['chrome', () => this.emitViewportChanged(true)],
  ]);
  /** Whether the buildable drape needs re-baking against the terrain as it now stands. */
  private buildableDirty = false;
  /** The render window, held open by the camera, the intro, the overlay and the object tweens. */
  private frames = new FrameLoop(() => this.scheduleFrame(), [
    () => this.cam.tickInertia(),
    () => { if (!this.cam.introActive) return false; this.cam.animateIntro(); return true; },
    () => { if (!this.cam.camTween) return false; this.cam.animateCamTween(); return true; },
    (now) => (this.viewsMoved = this.sceneViews?.tick(now) ?? false),
    () => this.overlayLayer?.tick() ?? false,
    () => this.motion.tickPlops(),
    () => this.motion.tickSpins(),
    () => this.motion.tickGroupArc(),
    () => this.stepGridShift(),
  ]);
  /** The photo, play and build views, which own the camera while one is on, and the walking
   *  world they read. */
  private sceneViews: SceneViews | null = null;
  private sceneLens = 1;
  private requestedPhoto?: PhotoLanding;
  private viewsMoved = false;
  private readonly walk = new SceneWalk({
    state: () => this.meshState(), drawn: (id) => this.instances.drawn(id), boundingBox: (id) => this.instances.boundingBox(id),
  });
  /** How this scene's objects give way near the camera, which its views set. */
  private readonly fade = createProximityFade();
  /** Called with the lens a wheel or a pinch set in the photo view. */
  onSceneLens: ((lens: number) => void) | null = null;
  private running = true;
  private raf = 0;
  private busDetach: (() => void) | null = null;
  /** Lightweight effects profile; drawing-buffer resolution is budgeted separately. */
  private lite = false;
  private modelQuality = (): GlQuality => this.lite ? 'lite' : 'full';
  private frameBudget = new LiteFrameBudget();
  private resolutionLimited = false;
  private previousFrameContinuous = false;
  private boxWatch: ResizeObserver | null = null;
  private disposed = false;
  onPerformanceLimit: (() => void) | null = null;
  private contacts?: ContactLayer;
  private assets?: AssetLayer;
  private vegetation?: VegetationLayer;
  private vegetationOptions: VegetationOptions = { trees: true, grass: true, wind: true };

  setVegetation(options: VegetationOptions): void {
    this.vegetationOptions = { ...options };
    this.recastShadows();
    this.requestRender();
  }

  private readonly streamTime = { value: 0 };
  private daylightActive = false;
  private profile = defaultProfile;
  private offshore?: ReturnType<typeof reefs>;
  private floating?: ReturnType<typeof particles>;
  private clearSky?: () => void;

  private applySky(): void {
    this.clearSky?.();
    const p = this.profile;
    const restore = previewDaylight(this.scene, this.sun, p);
    this.floating = p.particles && !this.lite ? particles(this.scene, this.streamTime, p, this.controls.target) : undefined;
    if (p.sky && p.fog && !this.lite) {
      const { width, height } = this.liveState.template;
      this.offshore = reefs(width, height, p.environment);
      this.scene.add(this.offshore.mesh);
    }
    this.daylightActive = true;
    this.clearSky = () => {
      this.daylightActive = false;
      this.offshore?.dispose();
      this.offshore = undefined;
      this.floating?.dispose();
      this.floating = undefined;
      restore();
    };
  }

  setProfile(p: RenderProfile): void {
    const previous = this.profile;
    this.profile = p;
    this.terrain.setTerrainOptions(p);
    this.terrain.setWaterOptions({ water: p.water, dynamic: p.waves, waterfall: p.falls, reflections: p.reflection });
    this.vegetationOptions = { trees: p.trees, grass: p.grass, wind: p.wind };
    sceneStyle(this.streamTime).value.set(Number(p.grade), Number(p.environment === 'snow'));
    if (this.original.length) {
      if (previous.environment !== p.environment || previous.particles !== p.particles ||
        previous.fog !== p.fog || previous.sky !== p.sky || previous.ultra !== p.ultra) this.applySky();
      this.presenter.setProfile(p);
      if (previous.remodel !== p.remodel) this.roads.setPreview(true, p.remodel);
      if (previous.trees !== p.trees || previous.remodel !== p.remodel || previous.bevel !== p.bevel) this.recastShadows();
      this.requestRender();
    }
  }

  compareFrames(): string[] {
    const high = !!this.original.length;
    try {
      this.setHighQuality(false);
      const classic = this.captureImage();
      this.setHighQuality(true);
      return [classic, this.captureImage()];
    } finally {
      this.setHighQuality(high);
    }
  }
  private readonly original: (() => void)[] = [];
  private waterTimer: number | undefined;
  private stopMotionWatch: () => void = () => {};
  private stopWater = (): void => {
    if (this.waterTimer !== undefined) window.clearTimeout(this.waterTimer);
    this.waterTimer = undefined;
  };

  /** One idle frame at a time. Pointer motion continues at the normal display cadence. */
  private animateWater(): void {
    this.stopWater();
    if (!this.original.length || document.hidden || isMotionReduced()) return;
    const hasParticles = this.profile.particles && !this.lite && this.controls.getDistance() < 58;
    if (!this.terrain.waterAnimated && !this.vegetation?.animated && !this.assets?.animated && !hasParticles) return;
    this.waterTimer = window.setTimeout(() => {
      this.waterTimer = undefined;
      this.frames.keepOpen(1);
      this.scheduleFrame();
    }, this.lite ? 66 : 32);
  }

  setHighQuality(enabled: boolean): void {
    if (enabled === !!this.original.length) return;
    this.stopWater();
    if (enabled) {
      if (!this.lite) this.contacts = new ContactLayer(this.scene);
      this.assets = new AssetLayer(this.renderer, this.fade, () => {
        this.recastShadows();
        this.requestRender();
      });
      this.vegetation = new VegetationLayer(this.scene, this.fade, this.streamTime);
      this.applySky();
      this.original.push(() => { this.clearSky?.(); this.clearSky = undefined; },
        previewMaterial(this.sharedMat, 'object', this.streamTime),
        previewMaterial(this.modelMat, 'object', this.streamTime));
      this.stopMotionWatch = onReducedMotionChange(this.requestRender);
    } else {
      this.contacts?.dispose();
      this.contacts = undefined;
      this.visibleModels.reset(this.instances.groups);
      this.assets?.dispose();
      this.assets = undefined;
      this.vegetation?.dispose();
      this.vegetation = undefined;
      this.stopMotionWatch();
      for (const restore of this.original.splice(0)) restore();
    }
    this.presenter.setProfile(enabled ? this.profile : undefined);
    this.roads.setPreview(enabled, this.profile.remodel);
    this.terrain.setPreview(enabled, this.streamTime);
    this.recastShadows();
    this.requestRender();
  }

  private onVisibility = (): void => {
    if (document.hidden) { this.stopWater(); this.frameBudget.reset(); cancelAnimationFrame(this.raf); this.raf = 0; }
    else this.requestRender();
  };
  private contextLost = false;
  /** Told when the lost context never comes back; the owner rebuilds the scene on a fresh one. */
  onUnrecoverableLoss: (() => void) | null = null;
  private unwatchContext: () => void = () => {};

  /** The camera moved, or with `content` what it shows changed under it: the pointer machine
   *  re-samples and the chrome re-anchors. */
  private emitViewportChanged(content = false): void {
    const zoom = this.cam.zoomPercent() / 100;
    this.bus?.emit('viewport-changed', content ? { zoom, content: true } : { zoom });
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.stopWater();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  /** The shadow map is frozen between frames; whatever moves a caster or a receiver recasts it. */
  private recastShadows(): void {
    this.presenter.invalidateSun();
    this.renderer.shadowMap.needsUpdate = true;
  }

  private onContextRestored = (): void => {
    this.contextLost = false;
    // The frozen shadow map died with the context; recompute it once on the restored one.
    this.recastShadows();
    this.requestRender();
  };

  /** Fetches the models `state`'s objects draw with, so a scene built for it next shows each object
   *  from its first frame. A failed fetch is left to the object layer, which keeps asking. */
  static prepare(state: GridState): Promise<void> {
    return loadMapModels(state).catch(() => {});
  }

  /** `bus` makes this a view on the editor: it tells camera moves there, and mirrors the map's edits
   *  unless `still` (a stand-in, `state/map/map-stand-in.ts`, whose map the edits are not). */
  constructor(private container: HTMLElement, private liveState: GridState, bus?: EventBus<EditorEvents>, opts?: { still?: boolean }) {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    // On a software rasterizer (glQuality 'lite') every pixel is CPU work, which shadow maps and the
    // MSAA target multiply; lite drops both and renders at 1x.
    this.lite = glQuality() === 'lite';
    this.presenter = new Presenter(container, w, h, this.lite, this.frameBudget.scale);
    this.renderer = this.presenter.renderer;
    this.loupeSource = { canvas: this.renderer.domElement, requestFrame: this.requestRender };
    // A GPU reset loses the context mid-session. preventDefault asks the browser for a restore;
    // rendering pauses meanwhile, and the restore reopens the render window.
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    this.unwatchContext = watchContextLoss(this.renderer.domElement, {
      isLost: () => this.renderer.getContext().isContextLost(),
      onUnrecovered: () => this.onUnrecoverableLoss?.(),
    });

    const sky = skyBackground();
    this.scene.background = sky;
    this.disposables.push(sky);
    this.cam = new SceneCamera(w / h, this.renderer.domElement, {
      requestRender: this.requestRender,
      viewportChanged: () => this.emitViewportChanged(),
      template: () => this.liveState.template,
      viewHeight: () => this.container.clientHeight,
      groundAt: (x, z) => surfaceHeightAt(this.meshState(), x, z),
    });
    this.camera = this.cam.camera;
    this.controls = this.cam.controls;
    this.shots = new SceneCapture({
      canvas: this.renderer.domElement,
      drawNow: () => { this.arrival.land(); this.wakeForPicture(); this.renderFrame(); },
      camera: this.cam,
    });

    this.sun = addLights(this.scene);
    // Lambert = clean, vibrant diffuse (no PBR roughness desaturation); flat-shaded
    // for the chunky low-poly read; DoubleSide so no face can vanish from any angle.
    this.sharedMat = new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide });
    // Bespoke models bake their own (multi-)colours into vertex colours.
    this.modelMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    addProximityFade(this.sharedMat, this.fade);
    addProximityFade(this.modelMat, this.fade);
    this.disposables.push(this.sharedMat, this.modelMat);
    this.instances = new ObjectLayer3D({
      scene: this.scene, sharedMat: this.sharedMat, modelMat: this.modelMat,
      state: () => this.liveState, hiddenLayers: () => this.hiddenLayers, quality: this.modelQuality,
      running: () => this.running, requestRender: this.requestRender,
      modelsArrived: () => {
        this.walk.stale();
        this.recastShadows();
        this.objectDirty.mark('chrome');
        this.requestRender();
      },
    });
    this.motion = new ObjectMotion({
      drawn: (id) => this.instances.drawn(id), state: () => this.liveState,
      recastShadows: () => this.recastShadows(),
      rebuildRoads: (offsets) => this.roads.rebuild(offsets),
    });
    this.previews = new ObjectPreviews({
      state: () => this.liveState, instances: this.instances, motion: this.motion,
      rebuildRoads: (state) => this.roads.rebuild(undefined, state),
      changed: () => { this.recastShadows(); this.requestRender(); },
    });
    this.legend = new LabelLayer3D(this.scene);

    this.buildTerrain(this.liveState);
    this.scene.add(this.arrows.group);
    this.scene.add(this.notes.group);
    this.arrows.flush(this.meshState(), this.hiddenLayers);
    if (bus) this.bus = bus;
    if (bus && !opts?.still) {
      // Live edit sync: an edit dirties its chunks (+1-cell ring — neighbors'
      // exposed faces and backing change too); the render loop remeshes them.
      const showCells = (data: EditorEvents['cells-changed'], staged: boolean) => {
        this.viewCache = null;
        this.groundTop = null;
        this.walk.stale();
        const { width, height } = this.liveState.template;
        const terrainCells = cellsOn(data.cells, TERRAIN_GRID);
        for (const k of dirtyChunksFor([...terrainCells, ...waterInLine(this.liveState, terrainCells)], width, height)) this.terrain.dirty.add(k);
        this.arrows.cellsChanged(terrainCells, this.liveState);
        // The buildable drape is baked at each cell's surface height, so terrain moving under a
        // painted region leaves it describing ground that is gone — a generation's old elevations,
        // standing until the region happened to be shown again.
        this.buildableDirty = true;
        if (staged && terrainCells.length > 0) this.overlayLayer?.flashCommit([cellSet(TERRAIN_GRID, terrainCells)]);
        this.requestRender();
      };
      // A paused scene shows nothing, so nothing of it arrives in stages.
      const onCells = (data: EditorEvents['cells-changed']) => {
        const still = stagedWithoutTerrain(data.cause, cellsOn(data.cells, TERRAIN_GRID));
        if (this.running && !still) this.arrival.show(data.cause, (staged) => showCells(data, staged));
        else { if (!still) this.arrival.land(); showCells(data, false); }
      };
      const onObjects = (data: EditorEvents['objects-changed']) => {
        this.walk.stale();
        // A paused scene (the 2D view standing over this one) mirrors nothing per object: a road
        // fill is thousands of these events, and instancing them into meshes nobody can see costs
        // more than rebuilding the whole set from the live map once on resume.
        if (!this.running) {
          this.arrival.land();
          this.objectsStale = true;
          if (data.added) this.instances.prefetch(data.added);
          return;
        }
        for (const step of arrivalSteps(data)) {
          this.arrival.show(step.cause, (staged) => {
            this.walk.stale();
            const roads = this.instances.applyChange(step);
            if (roads || this.roads.affectsLandings(step)) this.objectDirty.mark('roads');
            if (step.added?.length) this.objectDirty.mark('icons');
            if (staged && !isMotionReduced()) for (const added of step.added ?? []) this.motion.plops.set(added.id, performance.now());
            this.recastShadows();
            this.objectDirty.mark('chrome');
            this.requestRender();
          });
        }
      };
      this.busDetach = listenAll(bus, {
        'cells-changed': onCells,
        'objects-changed': onObjects,
        'validation-failed': (data) => { this.overlayLayer?.flashErrors(data.errors); },
        'history-applied': ({ cells, objects }) => { this.arrival.land(); this.overlayLayer?.flashCommit(resolveHistoryFlash(cells, objects)); },
      });
    }
    this.instances.buildAll();

    const off = mapCenterOffset(this.liveState.template.width, this.liveState.template.height);
    const bounds = islandBounds(this.liveState.template, layerToY(maxHeight(this.liveState)));
    this.cam.frame(bounds);
    // Fog melts distant terrain into the horizon band (depth + immersion).
    this.scene.fog = new THREE.Fog(HORIZON, this.controls.maxDistance * 0.45, this.controls.maxDistance * 1.3);
    setupShadows(this.scene, this.sun, { halfX: off.x, halfZ: off.z, maxY: bounds.maxY });
    this.cam.beginIntro(!isMotionReduced() && !this.lite);

    // Shadows are baked once and frozen: geometry, sun and water stand still while the camera moves.
    this.renderer.shadowMap.autoUpdate = false;
    this.presenter.primeLightState(this.scene, this.camera);
    this.recastShadows();

    // The host box changes without the window (the assistant's dock takes a strip of it); the window
    // listener stays for page-zoom steps, which redefine the css px the box is measured in.
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver === 'function') {
      this.boxWatch = new ResizeObserver(this.onResize);
      this.boxWatch.observe(this.container);
    }
    this.requestRender();
  }

  /** Open a short keep-alive render window (coalesced, spam-safe). */
  requestRender = (): void => {
    this.frames.request();
  };

  private scheduleFrame(): void {
    if (!this.raf && this.running && !this.disposed && !this.contextLost && (!IS_LITE || !document.hidden)) this.raf = requestAnimationFrame(this.loop);
  }

  /** Run `cb` after the next frame this scene draws. The loop renders on demand, so the request
   *  also opens the render window — a waiter wants the current scene on screen, not the next edit's. */
  onNextPaint(cb: () => void): void {
    this.frames.onNextPaint(cb);
  }

  private present = (): void => this.presenter.present(this.scene, this.camera, this.sun);

  /** Draw one frame. Every producer of a visible frame (loop, capture, intro skip) goes through
   *  here so on-screen and captured frames share one pipeline. */
  private renderFrame(): void {
    if (this.contextLost) return;
    this.arrows.group.visible = !this.original.length || this.profile.arrows;
    this.gridUniforms.uGridPixelRatio.value = this.presenter.gridPixelRatio();
    this.flushTerrainDirty();
    this.objectDirty.flush();
    // A cut from the overview can leave the previous near plane beyond
    // the entire grove. Fit the projection before any visibility or LOD
    // decision so the first still and subsequent motion use the same lens.
    this.cam.fitNear(this.ceiling());
    this.floating?.update(this.instances.groups, this.profile.wind && this.profile.trees && !isMotionReduced());
    // Select the active mesh before projecting variant-specific contacts.
    const wind = this.profile.wind && !this.lite && !isMotionReduced();
    this.assets?.setBreeze(this.streamTime.value, wind);
    this.assets?.update(this.instances.groups, this.lite ? 100 : this.controls.getDistance(), this.camera.position, this.camera.fov, this.profile.remodel);
    this.contacts?.setBreeze(this.streamTime.value, wind && this.profile.trees, wind);
    this.contacts?.update(this.instances.groups, this.controls.target, this.profile.contact && this.controls.getDistance() < 52,
      this.profile.environment === 'night');
    if (this.contacts) {
      this.roads.setPorch(this.profile.grade && this.profile.environment === 'day'
        ? this.contacts.roadToPorch : undefined);
    }
    if (this.vegetation) {
      const options = this.vegetationOptions;
      const distance = this.controls.getDistance();
      this.vegetation.update(this.meshState(), this.instances.groups, this.controls.target,
        this.lite ? Math.max(35, distance) : distance * (this.profile.ultra ? .62 : 1), {
          snow: this.profile.environment === 'snow',
          daySun: this.profile.environment === 'day' ? this.sun : undefined,
          trees: options.trees,
          remodel: this.profile.remodel,
          grass: options.grass && !this.hiddenLayers.size,
          wind: options.wind && !this.lite && !isMotionReduced(),
          camera: this.camera,
        });
    }
    this.notes.flush();
    this.overlayLayer?.flush();
    this.notes.fitLabels(this.camera, this.container.clientHeight);
    this.overlayLayer?.renderPasses(this.renderer, this.presenter.frameSize());
    if (this.daylightActive && this.scene.fog instanceof THREE.Fog) {
      const fog = this.scene.fog;
      const [start, end] = hazeRange(this.camera.position.distanceTo(this.controls.target), this.camera.getEffectiveFOV());
      fog.near = start * this.profile.haze;
      fog.far = end * this.profile.haze;
    }
    if (this.daylightActive && this.scene.background instanceof THREE.Texture &&
        this.scene.background.name === 'preview-sky-strip') {
      this.camera.updateMatrixWorld();
      this.offshore?.update(this.camera, this.controls.getDistance());
      aimSky(this.scene.background, this.camera, this.streamTime.value);
    }
    if (this.original.length) this.visibleModels.draw(this.instances.groups, this.camera, this.present);
    else this.present();
    loupeFramePainted(this.loupeSource);
    this.frames.painted();
  }

  /** The world height nothing this scene draws stands above: the highest object drawn so far, or a
   *  carried model as tall as any built, standing on the map's highest ground. */
  private ceiling(): number {
    // Terrain held as it stood before a placement may be higher than the map's own.
    if (this.turnHold) return Math.max(this.instances.top(), layerToY(ELEVATION_MAX) + tallestModel()) + CEILING_ROOM;
    this.groundTop ??= layerToY(maxHeight(this.liveState));
    return Math.max(this.instances.top(), this.groundTop + tallestModel()) + CEILING_ROOM;
  }

  /** The current framing as a PNG data URL, for the in-view screenshot button. */
  captureImage(): string {
    return this.shots.image();
  }

  /** The current framing cropped to a centred rect of `aspect` (width over height), so the
   *  edit-mode download matches the viewfinder and the exported shot. */
  captureFramed(aspect: number): string {
    return this.shots.framed(aspect);
  }

  /** Poses the camera at `angle` and captures it: the export's several stills from one scene. */
  captureFromAngle(angle: CameraAngle): string {
    return this.shots.fromAngle(angle);
  }

  /** What this view shows inside the client box `box` (`state/display/view-camera.ts:SeenView`); null before its canvas is laid out. */
  seenIn(box: ScreenBox): SeenView | null {
    const rect = viewportRect(this.renderer.domElement);
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      ...this.cam.pose(), aspect: rect.width / rect.height,
      part: { x: (box.left - rect.left) / rect.width, y: (box.top - rect.top) / rect.height, w: box.width / rect.width, h: box.height / rect.height },
    };
  }

  /** Captures exactly the part of a view `seen` holds (`seenIn`), from this scene of the same map. */
  captureSeen(seen: SeenView): string {
    return this.shots.seen(seen);
  }

  /** Takes `other`'s camera exactly: a scene of the same template drawn in its place keeps the view. */
  adoptCamera(other: MapRenderer3D): void {
    this.cam.adopt(other.cam);
  }

  /** Frame a selected object or the visible mesh at screen centre. Read its actual geometry,
   * not the placement footprint, which need not include the eaves or the crown. */
  private subjectFrame(selected?: string) {
    if (this.sceneViews?.owns()) return null;
    const rect = viewportRect(this.renderer.domElement);
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (selected === undefined) this.camera.updateMatrixWorld();
    const id = selected ?? this.pickObjectAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!id) return null;
    const box = new THREE.Box3(), part = new THREE.Box3(), transform = new THREE.Matrix4();
    for (const { group, slot } of this.instances.drawn(id)) {
      // Hidden elevations keep a canonical transform, but the drawn matrix has zero scale.
      group.mesh.getMatrixAt(slot, transform);
      if (!transform.determinant()) continue;
      transform.premultiply(group.mesh.matrixWorld);
      if (!group.geo.boundingBox) group.geo.computeBoundingBox();
      box.union(part.copy(group.geo.boundingBox!).applyMatrix4(transform));
    }
    if (box.isEmpty()) return null;
    const { eye, target } = this.cam.pose();
    const yaw = Math.atan2(eye.x - target.x, eye.z - target.z) * 180 / Math.PI;
    const state = this.meshState(), ray = new THREE.Raycaster();
    const height = (x: number, z: number) => surfaceHeightAt(state, x, z);
    const clear = (eye: WorldPoint, aim: WorldPoint): boolean => {
      if (this.walk.roofed(eye.x, eye.z, eye.y - .2)) return false;
      ray.ray.origin.copy(eye);
      return subjectVisible(box, aim, point => {
        const dir = ray.ray.direction.subVectors(point, eye);
        ray.far = dir.length();
        dir.normalize();
        const hit = this.instances.pick(ray);
        if (hit && hit.id !== id) return 'blocked';
        const end = hit?.dist ?? ray.far;
        for (let d = 0; d < end; d += .2) {
          if (eye.y + dir.y * d <= height(eye.x + dir.x * d, eye.z + dir.z * d)) return 'blocked';
        }
        return hit ? 'subject' : 'open';
      });
    };
    return { box, yaw, height, clear };
  }

  subjectLens(selected?: string, framing: 'whole' | 'front' = 'whole'): PreviewCamera | null {
    const frame = this.subjectFrame(selected);
    if (!frame) return null;
    const compose = framing === 'front' ? frontLens : subjectLens;
    return compose(frame.box, this.camera.aspect, frame.yaw, frame.height, frame.clear);
  }

  subjectPhoto(selected?: string): PhotoLanding | null {
    const frame = this.subjectFrame(selected);
    if (!frame) return null;
    const view = { aspect: this.camera.aspect, lens: this.sceneLens, azimuth: frame.yaw };
    return photoLanding(frame.box, view, this.walk.world(), frame.clear);
  }

  /** The rail can remount when the editor hides its controls. */
  visitingSubject(): boolean {
    return !!(this.requestedPhoto || this.sceneViews?.guidedOrbit());
  }

  /** Use the centre ray, even if the orbit pivot is behind a hillside.
   * A real deck visible above the water wins before the riverbed. */
  trailPhoto(): PhotoLanding | null {
    if (this.sceneViews?.owns()) return null;
    const rect = viewportRect(this.renderer.domElement);
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.camera.updateMatrixWorld();
    const rc = screenRay(this.camera, rect.left + rect.width / 2, rect.top + rect.height / 2, rect);
    const { origin, direction } = rc.ray;
    const state = this.meshState();
    const ground = pickSurface(state, origin, direction);
    if (!ground) return null;
    const world = this.walk.world(), mesh = this.instances.pick(rc);
    let hit = ground.point;
    if (mesh && mesh.dist <= Math.hypot(hit.x - origin.x, hit.y - origin.y, hit.z - origin.z) + .05) {
      const point = rc.ray.at(mesh.dist, new THREE.Vector3());
      if (world.floorAt(point.x, point.z)?.deck) hit = { x: point.x, y: point.y, z: point.z };
    }
    const offset = mapCenterOffset(state.template.width, state.template.height);
    const roads = roadLookup(state);
    const bearing = Math.atan2(-direction.x, -direction.z);
    return trailLanding(hit, { bearing, lens: this.sceneLens, aspect: this.camera.aspect }, world,
      (x, z) => !!roads(Math.floor(x + offset.x), Math.floor(z + offset.z)));
  }

  enterTrailPhoto(enter: () => boolean): boolean {
    return this.enterPhoto(this.trailPhoto(), enter);
  }

  enterSubjectPhoto(selected: string | undefined, enter: () => boolean): boolean {
    return this.enterPhoto(this.subjectPhoto(selected), enter);
  }

  /** Keep the request only during this synchronous store transaction. React
   * can deliver setSceneView before or after the change handler returns. */
  private enterPhoto(plan: PhotoLanding | null, enter: () => boolean): boolean {
    if (!plan) return false;
    this.requestedPhoto = plan;
    try {
      if (!enter()) return false;
      this.setSceneView('photo');
      return true;
    } finally {
      this.requestedPhoto = undefined;
    }
  }

  /** A one-shot query against this map's current geometry. No per-frame camera work. */
  streetLens(): PreviewCamera | null {
    if (this.sceneViews?.owns()) return null;
    const state = this.meshState();
    return streetLens(this.cam.pose(), this.camera.aspect, (x, z) => surfaceHeightAt(state, x, z), this.walk.world());
  }

  /** Narrow viewports need more room to keep seven cells across the short side. */
  fitDetail(lens: PreviewCamera): PreviewCamera {
    const limit = closestOrbitDistance(lens.fov, this.camera.aspect);
    return { ...lens, distance: Math.max(lens.distance, limit + .001) };
  }

  /** Shows or hides this scene's canvas, for a paused scene kept under another drawn in its place. */
  setShown(on: boolean): void {
    this.renderer.domElement.style.display = on ? '' : 'none';
  }

  calibrate(lens: PreviewCamera | null): boolean {
    return !this.sceneViews?.owns() && this.cam.calibrate(lens);
  }

  /** Pose the camera at a CameraAngle without capturing (`SceneCamera.applyCameraAngle`). */
  applyCameraAngle(angle: CameraAngle): void {
    this.cam.applyCameraAngle(angle);
  }

  /** Shows the map in `view`: the free view, or the photo, play or build view (`camera/scene-views.ts`). */
  setSceneView(view: SceneView): void {
    if (view !== 'free') this.sceneViews ??= this.buildSceneViews();
    this.sceneViews?.setView(view, this.requestedPhoto);
  }

  /** The walking views' lens, from half to double. */
  setSceneLens(lens: number): void {
    this.sceneLens = lens;
    this.sceneViews?.setLens(lens);
  }

  /** The photo, play and build views, built the first time the scene leaves the free view: a scene
   *  that never does (a preview, a still) carries none of their marks. */
  private buildSceneViews(): SceneViews {
    const { width, height } = this.liveState.template;
    const half = mapCenterOffset(width, height);
    const views = new SceneViews({
      camera: this.camera, controls: this.controls, scene: this.scene, dom: this.renderer.domElement, fade: this.fade,
      world: () => this.walk.world(),
      largeBoxes: () => this.walk.largeBoxes(),
      pickGround: (o, d) => pickSurface(this.meshState(), { x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z })?.point ?? null,
      highestGround: () => { this.groundTop ??= layerToY(maxHeight(this.liveState)); return this.groundTop; },
      halfExtent: () => ({ x: half.x, z: half.z }),
      viewHeight: () => this.container.clientHeight,
      requestRender: this.requestRender,
      settleFree: () => { this.cam.landIntro(); this.cam.camTween = null; this.cam.cancelGlides(); },
      freeFramed: () => this.cam.restsFramed(),
      freeMoved: () => this.cam.leftFraming(),
      anchorPlace: () => anchorMiddle(this.meshState()),
      framedBearing: () => this.cam.framedBearing(),
      recastShadows: () => this.recastShadows(),
      lensChanged: (lens) => this.onSceneLens?.(lens),
    });
    views.setLens(this.sceneLens);
    this.cam.sceneViews = views;
    return views;
  }

  /** The current camera framing as a CameraAngle (`SceneCamera.getCurrentAngle`). */
  getCurrentAngle(): CameraAngle {
    return this.cam.getCurrentAngle();
  }

  /** Skip the ~0.8s camera fly-in intro and render one frame at the resting position.
   *  Used by the offscreen export capture path so it gets a fully-framed still without
   *  waiting for the animation loop. Safe to call even when the intro is already done. */
  skipIntroAndRender(): void {
    this.cam.landIntro();
    this.renderFrame();
  }

  private loop = (now: number): void => {
    this.raf = 0;
    if (!this.running || this.contextLost) return;
    if (this.original.length && !isMotionReduced()) this.streamTime.value = now * .001;
    if (!this.frames.advance(now)) return;
    if (this.sceneViews?.owns()) {
      // The scene views pose the camera themselves; the orbit controls rest until the free view is back.
      if (this.viewsMoved) this.emitViewportChanged();
    } else {
      this.cam.keepAboveGround();
      const follow = this.cam.followControls();
      if (follow?.more) this.frames.keepOpen(MOVE_WINDOW_FRAMES);
      if (follow?.moving) this.emitViewportChanged();
    }
    // The frame budget runs in every Lite build; only its increases depend on the picture profile.
    const started = IS_LITE ? performance.now() : 0;
    this.renderFrame();
    if (IS_LITE) {
      const step = this.frameBudget.step(started, performance.now() - started, {
        calls: this.presenter.frameCalls, triangles: this.presenter.frameTriangles, lite: this.lite,
        continuous: this.previousFrameContinuous,
        canIncrease: () => !this.resolutionLimited && canIncreaseRenderScale(),
      });
      if (step === 'fallback') {
        this.pause();
        this.onPerformanceLimit?.();
        return;
      }
      // A reduction is final: the scale never climbs back once the device has struggled.
      if (step === 'reduce' || step === 'enter-lite') this.resolutionLimited = true;
      if (step === 'enter-lite') {
        this.lite = true;
        this.instances.requalify();
        this.walk.stale();
        this.presenter.enterLite();
      }
      if (step) this.onResize();
    }
    this.previousFrameContinuous = this.frames.isOpen;
    if (this.frames.isOpen) this.scheduleFrame();
    else this.animateWater();
  };

  private buildTerrain(state: GridState): void {
    this.terrain = new TerrainLayer3D({
      scene: this.scene, meshState: () => this.meshState(), hiddenLayers: () => this.hiddenLayers,
      numbersShown: () => this.passive.numbers, gridUniforms: this.gridUniforms,
    });
    this.roads = new RoadSurfaces3D({
      clock: this.streamTime,
      scene: this.scene, state: () => this.liveState, hiddenLayers: () => this.hiddenLayers,
      maxAnisotropy: () => this.renderer.capabilities.getMaxAnisotropy(),
      disposed: () => this.disposed, requestRender: this.requestRender,
      rebuildOwed: () => this.objectDirty.mark('roads'),
    });
    // The reference grid + chunk bounds are draped onto the terrain via the material shader (world XZ),
    // so they follow the surface as a light texture. Align to macro cells + seed the live toggles.
    alignGridUniforms(this.gridUniforms, state.template, this.passive);
    this.terrain.drape();
    // Trimmed road tiles (edge-cut corners) — a flat custom mesh; untrimmed roads stay instanced.
    this.roads.rebuild();
    this.terrain.buildAll(state);
  }

  /** The state the terrain mesher consumes: the live state, or (with layers
   *  hidden) its cached visibility view — 2D peel semantics via clampNeighbor. */
  private meshState(): GridState {
    if (this.hiddenLayers.size === 0) return this.turnHold ?? this.liveState;
    if (!this.viewCache) this.viewCache = visibilityView(this.liveState, this.hiddenLayers);
    return this.viewCache;
  }

  /** Meshes `prior` cells as they stood before a placement until the returned release, which remeshes
   *  the map's own. */
  private holdTerrain(prior: readonly GhostPrior[]): () => void {
    const held = scratchWithTerrain(this.liveState, prior);
    const { width, height } = this.liveState.template;
    const remesh = (): void => {
      for (const k of dirtyChunksFor([...prior, ...waterInLine(this.liveState, prior)], width, height)) this.terrain.dirty.add(k);
      this.arrows.cellsChanged(prior, this.liveState);
      this.requestRender();
    };
    this.turnHold = held;
    remesh();
    return () => { if (this.turnHold === held) this.turnHold = null; remesh(); };
  }

  /** Apply a layer-visibility change: remesh the affected chunks under the new
   *  peel view, zero-scale instanced objects on hidden elevations (their slot
   *  keeps its metadata, so unhiding rewrites the real transform), filter the
   *  trimmed-road mesh. */
  setLayerVisibility(visibility: Readonly<Record<number, boolean>>): void {
    const hidden = hiddenSetFrom(visibility);
    const changed = changedLayers(this.hiddenLayers, hidden);
    if (changed.length === 0) return;
    this.hiddenLayers = new Set(hidden);
    this.viewCache = null;
    this.walk.stale();
    const { width, height } = this.liveState.template;
    for (const k of dirtyChunksFor(cellsAffectedByLayerToggle(this.liveState, changed), width, height)) {
      this.terrain.dirty.add(k);
    }
    this.instances.applyLayerToggle(changed, hidden);
    this.roads.rebuild();
    // The arrows are scanned from the meshed map, which a toggle peels anew.
    this.arrows.invalidate();
    this.arrows.flush(this.meshState(), this.hiddenLayers);
    this.recastShadows();
    this.requestRender();
  }

  /** The plan-notes layer as the store holds it; the scene re-drapes the same ask itself when the
   *  ground moves. */
  setAnnotations(data: AnnotationsState | null, opts: AnnotationLayer3DOpts): void {
    this.notes.ask(data, opts);
  }

  /** Re-rasterise the note labels — for when the app's own fonts finish loading after the first
   *  bake, which would otherwise leave fallback-face lettering standing for the session. */
  rebakeAnnotationText(): void {
    this.notes.rebake();
    this.overlayLayer?.rebakeNoteText();
    this.requestRender();
  }

  /** Settings choices for the passive overlays. The grid + chunk bounds are draped via the terrain
   *  shader (see `draw/grid-drape.ts`) — a change is a uniform write, no rebuild, and a shown grid
   *  moving to another grid glides there frame by frame; only the layer numbers remesh with their
   *  chunks. */
  setPassiveOverlays(flags: PassiveOverlays): void {
    const rebuild = flags.numbers !== this.passive.numbers;
    if (flags.grid !== null) this.gridShift.aim(flags.grid, this.passive.grid !== null);
    this.writeCellShift();
    this.passive = { ...flags };
    if (rebuild) this.terrain.dirtyAll(this.liveState.template);
    this.gridUniforms.uGrid.value = flags.grid !== null ? 1 : 0;
    this.gridUniforms.uChunks.value = flags.chunks ? 1 : 0;
    this.legend.rebuild(this.liveState.template, this.passive.chunks);
    this.requestRender();
  }

  private writeCellShift(): void {
    this.gridUniforms.uCellShift.value.set(this.gridShift.offset.x, this.gridShift.offset.y);
  }

  /** One frame of a grid glide; whether the lines moved. */
  private stepGridShift(): boolean {
    if (!this.gridShift.step()) return false;
    this.writeCellShift();
    return true;
  }

  /** Remesh every chunk an edit dirtied — called once per rendered frame, so a
   *  multi-command stroke coalesces. Refreshes the frozen shadow map once. */
  private flushTerrainDirty(): void {
    this.terrain.prepareSteps(this.instances.parkSteps, this.instances.stepRevision);
    const remeshed = [...this.terrain.dirty];
    if (!this.terrain.flush()) return;
    this.arrows.flush(this.meshState(), this.hiddenLayers);
    // Re-baked here, with the terrain flush, so the drape and the ground under it are one frame's
    // worth of the same map. Coalesced with it too: a generation fires thousands of cells-changed.
    if (this.buildableDirty) { this.buildableDirty = false; this.overlayLayer?.refreshBuildable(); }
    this.overlayLayer?.groundMoved(remeshed);
    this.notes.groundMoved(remeshed);
    this.recastShadows();
  }

  /**
   * Follows the canvas box and draws the resized frame in the same task: a resize reallocates an
   * empty drawing buffer, and a render merely requested would let the compositor show it empty for
   * one frame. A ResizeObserver callback runs before that composite. The render window opens too,
   * since a box change often comes with controls still settling.
   */
  private onResize = (): void => {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cam.fitDollyRange();
    this.presenter.resize(w, h, this.frameBudget.scale);
    this.requestRender();
    // A paused scene is hidden and has given its frame buffers back (`pause`): it draws at the new
    // size on its first frame after `resume`, and a canvas whose own buffer went too keeps it so.
    if (this.running) this.renderFrame();
    else if (this.canvasRested) this.presenter.restCanvas();
  };

  /** Selection bounds use the occupied footprint in X/Z and the rendered body's vertical extent.
   *  Objects without an instanced body use the overlay's flat footprint fallback. */
  objectBoundingBox(id: string): THREE.Box3 | null {
    return this.instances.boundingBox(id);
  }

  /** The object whose mesh the pointer ray hits first — canopy, roof, or wall,
   *  not the ground cell under it. Terrain closer than the mesh occludes (null
   *  falls back to footprint hit-testing on the picked cell). */
  pickObjectAt(sx: number, sy: number): string | null {
    const rc = screenRay(this.camera, sx, sy, viewportRect((this.renderer.domElement as HTMLCanvasElement)));
    const best = this.instances.pick(rc);
    if (!best) return null;
    // Terrain in front of the mesh wins (a hill hides the tree behind it).
    const surface = pickSurface(this.meshState(), {
      x: rc.ray.origin.x, y: rc.ray.origin.y, z: rc.ray.origin.z,
    }, { x: rc.ray.direction.x, y: rc.ray.direction.y, z: rc.ray.direction.z });
    if (surface) {
      const d = Math.hypot(surface.point.x - rc.ray.origin.x, surface.point.y - rc.ray.origin.y, surface.point.z - rc.ray.origin.z);
      if (d < best.dist - 0.05) return null;
    }
    return best.id;
  }

  /** This scene as the tool layer's active view: surface-pick projection +
   *  the decal overlay. Created on first request; the overlay group joins the
   *  scene then (the read-only preview never pays for it). */
  asEditorView(): ActiveView {
    if (!this.editorView) {
      const overlay = new OverlayLayer3D({
        state: () => this.meshState(),
        liveState: () => this.liveState,
        requestRender: this.requestRender,
        previewJoins: (preview) => this.previews.ghostJoins(preview),
        moveObjects: (destinations, valid) => this.previews.move(destinations, valid),
        camera: this.camera,
        viewport: () => viewportRect(this.renderer.domElement),
        modelQuality: this.modelQuality,
        holdTerrain: (prior) => this.holdTerrain(prior),
      });
      this.scene.add(overlay.group);
      this.overlayLayer = overlay;
      this.editorView = {
        rendersState: () => this.liveState,
        onNextPaint: (cb: () => void) => this.onNextPaint(cb),
        showLoupe: (at) => showLoupe(this.loupeSource, at),
        hideLoupe,
        projection: new Projection3D({
          camera: this.camera,
          canvas: this.renderer.domElement as HTMLCanvasElement,
          state: () => this.meshState(),
          pickObjectAt: (sx, sy) => this.pickObjectAt(sx, sy),
          objectBoundingBox: (id) => this.objectBoundingBox(id),
          pickAnnotationLabel: (sx, sy) => this.notes.pickLabel(sx, sy, this.camera, viewportRect(this.renderer.domElement)),
          annotationLabelBox: (id) => this.notes.labelBox(id, this.camera, viewportRect(this.renderer.domElement)),
          rulerCellPixels: () => this.notes.rulerCellPixels(),
        }),
        overlay,
        // Under reduced motion neither decorative tween is registered: the instance already carries
        // its canonical transform, so skipping goes straight to the settled pose. The spin still has
        // to dirty the frozen shadow map by hand, since no tick will run to do it.
        plopObject: (id: string) => {
          if (!isMotionReduced()) this.motion.plops.set(id, performance.now());
          this.requestRender();
        },
        animateRotation: (id: string, fromDeg: number, toDeg: number, onFrame?: (eased: number) => void) => {
          // A joined fence takes its shape from its neighbours as well as its turn, so it switches at once.
          const obj = this.liveState.objects.get(id);
          if (isMotionReduced() || (obj && fenceJoins(this.liveState, obj) !== 0)) this.recastShadows();
          else this.motion.spins.set(id, { from: fromDeg, to: toDeg, born: performance.now(), onFrame });
          this.requestRender();
        },
        animateGroupRotation: (turn: GroupRotation, onFrame?: (eased: number) => void) => {
          if (isMotionReduced()) this.recastShadows();
          else this.motion.turnGroup(turn, onFrame);
          this.requestRender();
        },
        // No animateRemove: `deleteGroup` fires this hook, then removes the object, and the
        // objects-changed its transaction publishes has this scene's own listener free the departing
        // instance's slot and repack a different object into it before any render frame runs. A
        // tween would need a decoy mesh outside the InstancedMesh's dense packing, which this view
        // does not have; the object simply disappears with the InstancedMesh's next repaint.
        camera: this.cameraVerbs(),
      };
    }
    return this.editorView;
  }

  /** The camera verbs on their own, without the editing overlay `asEditorView` builds. The shot
   *  editor drives the same camera through the same gestures and never needs ghosts or rings. */
  cameraVerbs(): ViewCamera {
    return this.cam.cameraVerbs();
  }

  /** The dolly distance as a share of the fit distance — the zoom readout. */
  zoomPercent(): number {
    return this.cam.zoomPercent();
  }

  /** Halt the render loop while this view is hidden (the canvas stays alive with the scene's
   *  geometry, textures and programs); resume() restarts it. No-ops after destroy(). */
  pause(): void {
    this.stopWater();
    this.arrival.land();
    this.frameBudget.reset();
    this.previousFrameContinuous = false;
    this.running = false;
    this.cam.cancelGlides();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    // A paused scene draws no frame: its frame buffers and its shadow map go, and `resume` casts the
    // shadows again into a map the next frame allocates.
    this.giveBack();
  }

  /** A paused scene's frame buffers and shadow map go; the next frame drawn allocates the target
   *  again, and whoever draws it casts the shadows again first. */
  private giveBack(): void {
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.presenter.rest();
  }

  /** A picture asked of a paused scene: the shadows are cast again and the canvas takes its size
   *  for the frame about to be drawn, and both go again once the task that reads it is over. */
  private wakeForPicture(): void {
    if (this.running || this.disposed) return;
    this.recastShadows();
    const rested = this.canvasRested;
    if (rested) {
      this.canvasRested = false;
      this.presenter.resize(this.container.clientWidth || 1, this.container.clientHeight || 1, this.frameBudget.scale);
    }
    setTimeout(() => {
      if (this.running || this.disposed) return;
      this.giveBack();
      if (rested) this.restCanvas();
    }, 0);
  }

  /** Whether the canvas's drawing buffer is given back (`restCanvas`). */
  private canvasRested = false;

  /** Gives back the canvas's drawing buffer too, once a paused scene's canvas has left the screen:
   *  until then it shows its last frame as it fades out. `resume` sizes it to its box and draws. */
  restCanvas(): void {
    if (this.disposed || this.running || this.canvasRested) return;
    this.canvasRested = true;
    this.presenter.restCanvas();
  }

  resume(): void {
    if (this.disposed || this.running) return;
    this.running = true;
    this.recastShadows();
    if (this.canvasRested) {
      // Sized to its box again and drawn in the same task: the allocation clears the canvas.
      this.canvasRested = false;
      this.onResize();
    }
    if (this.objectsStale) {
      this.objectsStale = false;
      this.resetObjects();
    }
    this.requestRender();
  }

  /** Rebuild the instanced-object set from the live map; every in-flight per-object tween is
   *  bookkeeping about the set this scene stopped mirroring. */
  private resetObjects(): void {
    this.walk.stale();
    this.instances.reset();
    this.motion.clear();
    this.objectDirty.mark('roads');
    this.objectDirty.mark('icons');
    this.objectDirty.mark('chrome');
    this.recastShadows();
  }

  destroy(): void {
    this.stopWater();
    this.stopMotionWatch();
    for (const restore of this.original.splice(0)) restore();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.disposed = true;
    this.running = false;
    this.arrival.drop();
    this.frames.painted();  // a disposed scene never draws again; a waiter must not hang on it
    releaseLoupeSource(this.loupeSource);
    cancelAnimationFrame(this.raf);
    this.busDetach?.();
    this.overlayLayer?.dispose();
    this.notes.dispose();
    this.terrain.dispose();
    this.roads.dispose();
    window.removeEventListener('resize', this.onResize);
    this.boxWatch?.disconnect();
    this.boxWatch = null;
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.unwatchContext();
    this.sceneViews?.dispose();
    this.contacts?.dispose();
    this.cam.dispose();
    this.assets?.dispose();
    this.vegetation?.dispose();
    this.instances.dispose();
    this.legend.dispose();
    this.arrows.dispose();
    for (const d of this.disposables) d.dispose();
    this.releaseModelCaches();
    this.presenter.dispose();
  }
}
