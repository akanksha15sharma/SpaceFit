import type { Dimensions, FloorPlan, Point } from '../floor-plan';
import type { Grid } from './grid';
export type WalkingStart =
  | { kind: 'auto' }
  | { kind: 'point'; point: Point }
  | { kind: 'door'; id: string; side: 1 | -1 };
export interface WalkingOptions {
  widthM: number;
  cellSizeM: number;
  start: WalkingStart;
  goal: Point | null;
}
export const defaultWalkingOptions: WalkingOptions = {
  widthM: 0.6,
  cellSizeM: 0.05,
  start: { kind: 'auto' },
  goal: null,
};
export type StartStatus =
  | 'auto'
  | 'valid'
  | 'blocked'
  | 'outside'
  | 'no-space'
  | 'door-missing'
  | 'entry-blocked'
  | 'entry-too-narrow';
export interface NarrowPassage {
  id: string;
  kind: 'grid' | 'door';
  point: Point;
  widthM: number;
  cellCount: number;
}
export interface WalkingRegion {
  id: number;
  areaM2: number;
  point: Point;
}
export interface WalkingResult {
  grid: Grid;
  requestedCellSizeM: number;
  states: Uint8Array;
  clearanceM: Float32Array;
  narrow: Uint8Array;
  freeAreaM2: number;
  walkableAreaM2: number;
  reachableAreaM2: number | null;
  unreachableAreaM2: number | null;
  componentCount: number;
  inaccessibleCount: number;
  regions: WalkingRegion[];
  narrowPassages: NarrowPassage[];
  narrowCount: number;
  startStatus: StartStatus;
  startPoint: Point | null;
  goalPoint: Point | null;
  routeStatus:
    | 'not-requested'
    | 'found'
    | 'unreachable'
    | 'start-invalid'
    | 'goal-blocked'
    | 'goal-outside';
  path: Float32Array;
  distanceM: number | null;
  elapsedMs: number;
}
export interface WalkingRequest {
  type: 'analyse';
  id: number;
  room: Dimensions;
  plan: FloorPlan;
  options: WalkingOptions;
}
export type WalkingResponse =
  | { type: 'result'; id: number; result: WalkingResult }
  | { type: 'error'; id: number; error: string };
