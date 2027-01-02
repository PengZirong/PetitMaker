/**
 * The live 3D scene, registered by `Editor3DCanvas` as `map2d/scene/renderer-registry.ts` holds the
 * 2D renderer, and its camera for the save round trip. A camera is reported only from a scene built
 * for the map shown (`state/map/map-stand-in.ts:shownMap`), since a leftover scene's pose belongs to no
 * map now showing. Setting a camera poses a matching live scene, or parks the angle
 * (`shared/viewport/parked-camera.ts`) for the next scene built for the current map. A scene taken
 * down as its view was left (`shared/viewport/one-view.ts`) parks its camera the same way, and that
 * pose is reported while it waits, so a save made before the map's next scene stands still carries it.
 */
import type { GridState } from '../../../core/model/types';
import { singleSelection } from '../../../state/selection/selection';
import { useEditorStore } from '../../../state/store';
import type { PreviewCamera } from '../../../state/display/preview-camera';
import type { CameraAngle, SeenView } from '../../../state/display/view-camera';
import type { ScreenBox } from '../../../tools/pointer/runtime';
import type { MapRenderer3D } from './map-renderer';
import { parkCamera, parkedCamera } from '../../shared/viewport/parked-camera';
import { shownMap } from '../../../state/map/map-stand-in';

let scene: MapRenderer3D | null = null;
let builtFor: GridState | null = null;
/** The maps whose scene was taken down as its view was left, each until its next scene stands. */
const left = new WeakSet<GridState>();

/** Register the live scene + the map it was built for (null clears both, on dispose). */
export function setMapRenderer3D(next: MapRenderer3D | null, forState: GridState | null): void {
  scene = next;
  builtFor = forState;
  if (next && forState) left.delete(forState);
}

/** Parks `angle` for `map`, whose scene is being taken down as its view is left: the map's next
 *  scene starts from it, and until then it is the camera reported for the map. */
export function leaveCamera3D(map: GridState, angle: CameraAngle): void {
  left.add(map);
  parkCamera(map, 'view3d', angle);
}

function liveMatchingScene(): MapRenderer3D | null {
  if (!scene || builtFor !== shownMap(useEditorStore.getState())) return null;
  return scene;
}

export function get3DCamera(): CameraAngle | undefined {
  const live = liveMatchingScene();
  if (live) return live.getCurrentAngle();
  const shown = shownMap(useEditorStore.getState());
  return (shown && left.has(shown) ? parkedCamera(shown, 'view3d') : null) ?? undefined;
}

/** What the live scene of the map shown shows inside the client box `box` (`MapRenderer3D.seenIn`). */
export function seen3D(box: ScreenBox): SeenView | null {
  return liveMatchingScene()?.seenIn(box) ?? null;
}

/** The live scene's own frame of the map shown, as a PNG data URL; null with no such scene. Reading it
 *  draws one frame and moves nothing. */
export function image3D(): string | null {
  return liveMatchingScene()?.captureImage() ?? null;
}

export function set3DCamera(angle: CameraAngle): void {
  const s = liveMatchingScene();
  if (s) { s.applyCameraAngle(angle); return; }
  const state = useEditorStore.getState().gridState;
  if (state) parkCamera(state, 'view3d', angle);
}

export function subjectLens3D(framing: 'whole' | 'front' = 'whole'): PreviewCamera | null {
  const selected = singleSelection(useEditorStore.getState().selection);
  return liveMatchingScene()?.subjectLens(selected?.kind === 'object' ? selected.id : undefined, framing) ?? null;
}

export function visitingSubject3D(): boolean {
  return liveMatchingScene()?.visitingSubject() ?? false;
}

export function startSubjectPhoto3D(): boolean {
  return startWalk('subject');
}

export function startTrailPhoto3D(): boolean {
  return startWalk('trail');
}

function startWalk(source: 'subject' | 'trail'): boolean {
  const scene = liveMatchingScene(), state = useEditorStore.getState();
  if (!scene || state.sceneView !== 'free') return false;
  const enter = () => {
    state.setSceneView('photo');
    return useEditorStore.getState().sceneView === 'photo' && liveMatchingScene() === scene;
  };
  if (source === 'trail') return scene.enterTrailPhoto(enter);
  const selected = singleSelection(state.selection);
  return scene.enterSubjectPhoto(selected?.kind === 'object' ? selected.id : undefined, enter);
}

export function streetLens3D(): PreviewCamera | null {
  return liveMatchingScene()?.streetLens() ?? null;
}

/** Only presets can pull back. Keep user-entered calibrations exact. */
export function fitDetail3D(lens: PreviewCamera): PreviewCamera {
  return liveMatchingScene()?.fitDetail(lens) ?? lens;
}

/** Only the live map's free orbit can accept a measured pose. */
export function calibrate3D(lens: PreviewCamera | null): boolean {
  return liveMatchingScene()?.calibrate(lens) ?? false;
}

/** Synchronous pair so pointer motion cannot advance between exposures. */
export function compare3D(): string[] | null {
  return liveMatchingScene()?.compareFrames() ?? null;
}
