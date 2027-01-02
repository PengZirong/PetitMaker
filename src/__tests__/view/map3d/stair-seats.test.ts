import { expect, it } from 'vitest';
import * as THREE from 'three';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType, type PlacedObject, type Rotation } from '../../../core/model/types';
import { StairSeats } from '../../../view/map3d/geometry/terrain/stair-seats';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { ObjectLayer3D } from '../../../view/map3d/layers/object-layer';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { loadModels } from '../../../view/map3d/models/registry';
import type { MeshData } from '../../../view/map3d/geometry/types';

function fixture(rotation: Rotation) {
  const state = makeState();
  const vertical = rotation % 180 === 0, reverse = rotation >= 180;
  const at = (along: number, across: number) => vertical ? { x: across, y: along } : { x: along, y: across };
  const flight: PlacedObject = { id: 'stair', catalogId: 'ramp-park-steps',
    rotation, elevation: 1, position: at(4.5,15) };
  for (let i=0; i<3; i++) for (let j=13; j<=18; j++) {
    const { x,y } = at(reverse ? 7+i : 5-i, j);
    setTerrain(state,x,y,TerrainType.Mountain,1);
  }
  // The footprint straddles the join between buckets 0 and 1.
  function ray(depth: number, side: number) {
    const {x,y} = at(reverse ? 7.5-depth : 4.5+depth,16+side);
    return new THREE.Raycaster(new THREE.Vector3(x-10,3,y-10), new THREE.Vector3(0,-1,0));
  }
  return { state, flight, vertical, ray };
}

function projected(m: MeshData): number {
  let area = 0;
  const p = m.positions;
  for (let i=0; i<m.index.length; i+=3) {
    const a=m.index[i]!*3, b=m.index[i+1]!*3, c=m.index[i+2]!*3;
    area += Math.abs((p[b]!-p[a]!)*(p[c+2]!-p[a+2]!) - (p[c]!-p[a]!)*(p[b+2]!-p[a+2]!));
  }
  return area;
}

it.each([0,90,180,270] as const)('seats the original second tread at %i degrees without opening the cliff', rotation => {
  const { state, flight, vertical, ray } = fixture(rotation);
  const seats = new StairSeats(), dirty = new Set<string>();
  seats.update(state,[flight],new Set(),dirty);
  expect(dirty).toEqual(new Set(['0,0', vertical ? '1,0' : '0,1']));
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const bevel of [false,true]) {
    const chunks = [...dirty].map(key => {
      const [cx,cy] = key.split(',').map(Number);
      const {solid} = buildChunkTerrain(state,cx!,cy!,bevel,true);
      const area = projected(solid), color = solid.colors.slice(0,3);
      seats.apply(solid,key);
      expect(projected(solid)).toBeCloseTo(area,8);
      expect(solid.uv!.length).toBe(solid.positions.length/3*2);
      expect(solid.colors.length).toBe(solid.positions.length);
      expect(solid.colors.every((v,i) => v===color[i%3])).toBe(true);
      return new THREE.Mesh(toGeometry(solid,'stair seat'),mat);
    });
    const y = (depth: number, side: number) => ray(depth,side).intersectObjects(chunks,false)[0]!.point.y;
    for (const side of [-.96,-.4,0,.43,.96]) {
      expect(y(.37,side)).toBeCloseTo(1);
      expect(y(.56,side)).toBeLessThan(.81);
      expect(y(.76,side)).toBeLessThan(.81);
      expect(y(.98,side)).toBeLessThan(.81);
    }
    expect(y(.74,-1.04)).toBeCloseTo(1);
    expect(y(.74,1.04)).toBeCloseTo(1);
    for (const chunk of chunks) chunk.geometry.dispose();
  }
  mat.dispose();
});

it('invalidates both heads on support edits and ignores mismatched or unrelated flights', () => {
  const { state, flight } = fixture(0);
  const seats = new StairSeats(), dirty = new Set<string>();
  const update = (objects: PlacedObject[]) => {
    dirty.clear();
    seats.update(state,objects,new Set(),dirty);
    return dirty.size;
  };
  expect(update([{...flight, catalogId:'ramp-plank'}])).toBe(0);
  expect(update([{...flight, position:{x:15,y:5}}])).toBe(0);
  expect(update([flight])).toBe(2);
  expect(update([flight])).toBe(0);
  setTerrain(state,17,7,TerrainType.Mountain,1);
  expect(update([flight])).toBe(2);
  state.cells[7]![17]!.terrain=null;
  expect(update([flight])).toBe(2);
});

it('restores Classic terrain, hidden layers, removals, undo and paused object resets', async () => {
  const { state, flight, ray } = fixture(0);
  await loadModels([flight.catalogId]);
  const scene = new THREE.Scene(), hidden = new Set<number>();
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const objects = new ObjectLayer3D({
    scene:new THREE.Scene(), sharedMat:mat, modelMat:mat, state:()=>state, hiddenLayers:()=>hidden,
    quality:()=> 'full', running:()=>true, requestRender:()=>{}, modelsArrived:()=>{},
  });
  const layer = new TerrainLayer3D({
    scene, meshState:()=>state, hiddenLayers:()=>hidden, numbersShown:()=>false, gridUniforms:createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const at = () => {
    layer.prepareSteps(objects.parkSteps,objects.stepRevision);
    layer.flush();
    return ray(.71,.15).intersectObjects(scene.children,false)[0]!.point.y;
  };
  const place = () => {
    state.objects.set(flight.id,flight);
    objects.applyChange({added:[flight]});
  };
  place();
  const original = objects.groups.get('m:ramp-park-steps')!;
  const geometry = original.mesh.geometry;
  const stone = ray(.71,.15).intersectObject(original.mesh,false)[0]!.point.y;
  expect(stone).toBeCloseTo(.847,2);
  expect(at()).toBeCloseTo(1);
  layer.setPreview(true,{value:0});
  expect(at()).toBeLessThan(stone);
  expect(original.mesh.geometry).toBe(geometry);
  hidden.add(1);
  layer.dirty.add('0,0');
  expect(at()).toBeCloseTo(1);
  hidden.clear();
  layer.dirty.add('0,0');
  expect(at()).toBeLessThan(stone);
  state.objects.delete(flight.id);
  objects.applyChange({removed:[flight.id]});
  expect(at()).toBeCloseTo(1);
  place();
  expect(at()).toBeLessThan(stone);
  layer.setPreview(false,{value:0});
  expect(at()).toBeCloseTo(1);
  layer.setPreview(true,{value:0});
  expect(at()).toBeLessThan(stone);
  state.objects.clear();
  objects.reset();
  expect(at()).toBeCloseTo(1);
  layer.dispose(); objects.dispose(); mat.dispose();
});
