import { validBudget, type Budget } from './budget';
import {
  openingElevation,
  roomHeight,
  validRoomHeight,
} from './room-elevation';
import {
  furnitureError,
  normalizeRotation,
  type FurnitureItem,
} from './furniture';
/** All geometry uses metres, with origin at the room's north-west corner. */
export interface Point {
  x: number;
  y: number;
}
export interface Dimensions {
  heightM?: number;
  widthM: number;
  lengthM: number;
}
export interface Wall {
  id: string;
  start: Point;
  end: Point;
  thicknessM: number;
}
export interface Opening {
  id: string;
  wallId: string;
  kind: 'door' | 'window';
  offsetM: number;
  widthM: number;
  hinge: 'start' | 'end';
  heightM?: number;
  sillHeightM?: number;
}
export interface FloorPlan {
  budget?: Budget;
  version: 1;
  boundaryThicknessM: number;
  partitions: Wall[];
  openings: Opening[];
  furniture?: FurnitureItem[];
}
export interface Viewport {
  x: number;
  y: number;
  scale: number;
}
export const boundaryIds = ['north', 'east', 'south', 'west'] as const;
const EPS = 1e-7;
export const emptyPlan = (): FloorPlan => ({
  version: 1,
  boundaryThicknessM: 0.15,
  partitions: [],
  openings: [],
  furniture: [],
});
export const distance = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.y - a.y);
export function snap(value: number, step: number) {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0)
    throw new Error('Invalid grid coordinate.');
  return Math.round(value / step) * step;
}
export function snapPoint(point: Point, step: number): Point {
  return { x: snap(point.x, step), y: snap(point.y, step) };
}
export function screenToWorld(point: Point, view: Viewport): Point {
  return {
    x: (point.x - view.x) / view.scale,
    y: (point.y - view.y) / view.scale,
  };
}
export function worldToScreen(point: Point, view: Viewport): Point {
  return { x: point.x * view.scale + view.x, y: point.y * view.scale + view.y };
}
export function zoomAt(
  view: Viewport,
  pointer: Point,
  nextScale: number,
): Viewport {
  const world = screenToWorld(pointer, view);
  const scale = Math.max(0.1, Math.min(1200, nextScale));
  return {
    x: pointer.x - world.x * scale,
    y: pointer.y - world.y * scale,
    scale,
  };
}
export function fitView(
  room: Dimensions,
  width: number,
  height: number,
): Viewport {
  const scale = Math.max(
    0.1,
    Math.min(
      1200,
      Math.min((width - 100) / room.widthM, (height - 100) / room.lengthM),
    ),
  );
  return {
    x: (width - room.widthM * scale) / 2,
    y: (height - room.lengthM * scale) / 2,
    scale,
  };
}
export function getWalls(room: Dimensions, plan: FloorPlan): Wall[] {
  const { widthM: w, lengthM: l } = room;
  const t = plan.boundaryThicknessM;
  return [
    { id: 'north', start: { x: 0, y: 0 }, end: { x: w, y: 0 }, thicknessM: t },
    { id: 'east', start: { x: w, y: 0 }, end: { x: w, y: l }, thicknessM: t },
    { id: 'south', start: { x: w, y: l }, end: { x: 0, y: l }, thicknessM: t },
    { id: 'west', start: { x: 0, y: l }, end: { x: 0, y: 0 }, thicknessM: t },
    ...plan.partitions,
  ];
}
export function pointAt(wall: Wall, offset: number): Point {
  const length = distance(wall.start, wall.end);
  return {
    x: wall.start.x + ((wall.end.x - wall.start.x) * offset) / length,
    y: wall.start.y + ((wall.end.y - wall.start.y) * offset) / length,
  };
}
export function projectOffset(wall: Wall, point: Point) {
  const length = distance(wall.start, wall.end);
  return (
    ((point.x - wall.start.x) * (wall.end.x - wall.start.x) +
      (point.y - wall.start.y) * (wall.end.y - wall.start.y)) /
    length
  );
}
export function wallSegments(
  wall: Wall,
  openings: Opening[],
): [Point, Point][] {
  const intervals = openings
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offsetM - b.offsetM);
  const segments: [Point, Point][] = [];
  let cursor = 0;
  for (const opening of intervals) {
    if (opening.offsetM > cursor)
      segments.push([pointAt(wall, cursor), pointAt(wall, opening.offsetM)]);
    cursor = opening.offsetM + opening.widthM;
  }
  if (cursor < distance(wall.start, wall.end))
    segments.push([pointAt(wall, cursor), wall.end]);
  return segments;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function point(value: unknown): value is Point {
  return record(value) && finite(value.x) && finite(value.y);
}
function identifier(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 100;
}
function inside(p: Point, room: Dimensions) {
  return (
    p.x >= -EPS &&
    p.y >= -EPS &&
    p.x <= room.widthM + EPS &&
    p.y <= room.lengthM + EPS
  );
}
export function planError(room: Dimensions, value: unknown): string | null {
  if (
    !finite(room.widthM) ||
    !finite(room.lengthM) ||
    room.widthM < 0.5 ||
    room.lengthM < 0.5 ||
    room.widthM > 100 ||
    room.lengthM > 100
  )
    return 'Room dimensions must be between 0.5 and 100 m.';
  if (room.heightM !== undefined && !validRoomHeight(room.heightM))
    return 'Room height must be 2–6 m.';
  if (
    !record(value) ||
    value.version !== 1 ||
    (value.budget !== undefined && !validBudget(value.budget)) ||
    !finite(value.boundaryThicknessM) ||
    value.boundaryThicknessM < 0.05 ||
    value.boundaryThicknessM > 0.5 ||
    !Array.isArray(value.partitions) ||
    !Array.isArray(value.openings)
  )
    return 'Invalid floor plan format or wall thickness (0.05–0.5 m).';
  if (value.partitions.length > 100 || value.openings.length > 200)
    return 'A room supports up to 100 partitions and 200 openings.';
  const ids = new Set<string>(boundaryIds);
  for (const wall of value.partitions) {
    if (
      !record(wall) ||
      !identifier(wall.id) ||
      ids.has(wall.id) ||
      !point(wall.start) ||
      !point(wall.end) ||
      !finite(wall.thicknessM) ||
      wall.thicknessM < 0.05 ||
      wall.thicknessM > 0.5
    )
      return 'Invalid or duplicate wall.';
    if (
      !inside(wall.start, room) ||
      !inside(wall.end, room) ||
      distance(wall.start, wall.end) < 0.2
    )
      return 'Wall endpoints must be inside the room and at least 0.2 m apart.';
    ids.add(wall.id);
  }
  const walls = getWalls(room, value as unknown as FloorPlan);
  const openingIds = new Set<string>();
  const accepted: Opening[] = [];
  for (const candidate of value.openings) {
    if (
      !record(candidate) ||
      !identifier(candidate.id) ||
      openingIds.has(candidate.id) ||
      typeof candidate.wallId !== 'string' ||
      (candidate.kind !== 'door' && candidate.kind !== 'window') ||
      !finite(candidate.offsetM) ||
      !finite(candidate.widthM) ||
      candidate.widthM < 0.2 ||
      (candidate.hinge !== 'start' && candidate.hinge !== 'end')
    )
      return 'Invalid or duplicate door/window.';
    const wall = walls.find((w) => w.id === candidate.wallId);
    if (
      !wall ||
      candidate.offsetM < -EPS ||
      candidate.offsetM + candidate.widthM >
        distance(wall.start, wall.end) + EPS
    )
      return 'An opening must fit entirely on its wall.';
    if (
      candidate.heightM !== undefined &&
      (!finite(candidate.heightM) || candidate.heightM < 0.2)
    )
      return 'Opening height must be at least 0.2 m.';
    if (
      candidate.sillHeightM !== undefined &&
      (!finite(candidate.sillHeightM) ||
        candidate.sillHeightM < 0 ||
        (candidate.kind === 'door' && candidate.sillHeightM !== 0))
    )
      return 'Window sill must be non-negative; doors start at floor level.';
    const opening = candidate as unknown as Opening;
    if (
      openingElevation(roomHeight(room), opening).topM >
      roomHeight(room) + EPS
    )
      return 'Opening height and sill must fit within the room height.';
    if (
      accepted.some(
        (o) =>
          o.wallId === opening.wallId &&
          opening.offsetM < o.offsetM + o.widthM - EPS &&
          opening.offsetM + opening.widthM > o.offsetM + EPS,
      )
    )
      return 'Doors and windows on the same wall cannot overlap.';
    openingIds.add(opening.id);
    accepted.push(opening);
  }
  if (value.furniture !== undefined) {
    if (!Array.isArray(value.furniture) || value.furniture.length > 200)
      return 'A room supports up to 200 furniture items.';
    const furnitureIds = new Set<string>();
    for (const item of value.furniture) {
      const error = furnitureError(room, item);
      if (error) return error;
      const furniture = item as FurnitureItem;
      if (furnitureIds.has(furniture.id))
        return 'Duplicate furniture identity.';
      furnitureIds.add(furniture.id);
    }
  }
  return null;
}
export function assertPlan(room: Dimensions, plan: FloorPlan) {
  const error = planError(room, plan);
  if (error) throw new Error(error);
}
export type EditCommand =
  | { type: 'set-budget'; budget: Budget }
  | { type: 'resize'; widthM: number; lengthM: number; heightM?: number }
  | { type: 'boundary-thickness'; value: number }
  | { type: 'put-wall'; wall: Wall }
  | { type: 'delete-wall'; id: string }
  | { type: 'put-opening'; opening: Opening }
  | { type: 'delete-opening'; id: string }
  | { type: 'put-furniture'; item: FurnitureItem }
  | { type: 'delete-furniture'; id: string }
  | { type: 'apply-layout'; furniture: FurnitureItem[] };
export function editPlan<T extends Dimensions & { layout?: FloorPlan }>(
  room: T,
  command: EditCommand,
): T {
  const layout = structuredClone(room.layout ?? emptyPlan());
  let next = { ...room, layout };
  switch (command.type) {
    case 'set-budget':
      layout.budget = { ...command.budget };
      break;
    case 'apply-layout':
      layout.furniture = structuredClone(command.furniture);
      break;
    case 'put-furniture':
      layout.furniture = [
        ...(layout.furniture ?? []).filter(
          (item) => item.id !== command.item.id,
        ),
        {
          ...command.item,
          rotationDeg: normalizeRotation(command.item.rotationDeg),
        },
      ];
      break;
    case 'delete-furniture':
      layout.furniture = (layout.furniture ?? []).filter(
        (item) => item.id !== command.id,
      );
      break;
    case 'resize':
      next = {
        ...next,
        widthM: command.widthM,
        lengthM: command.lengthM,
        ...(command.heightM !== undefined ? { heightM: command.heightM } : {}),
      };
      break;
    case 'boundary-thickness':
      layout.boundaryThicknessM = command.value;
      break;
    case 'put-wall':
      if (boundaryIds.some((id) => id === command.wall.id))
        throw new Error('Use room dimensions to resize perimeter walls.');
      layout.partitions = [
        ...layout.partitions.filter((w) => w.id !== command.wall.id),
        structuredClone(command.wall),
      ];
      break;
    case 'delete-wall':
      if (boundaryIds.some((id) => id === command.id))
        throw new Error('Perimeter walls cannot be removed.');
      layout.partitions = layout.partitions.filter((w) => w.id !== command.id);
      layout.openings = layout.openings.filter((o) => o.wallId !== command.id);
      break;
    case 'put-opening':
      layout.openings = [
        ...layout.openings.filter((o) => o.id !== command.opening.id),
        { ...command.opening },
      ];
      break;
    case 'delete-opening':
      layout.openings = layout.openings.filter((o) => o.id !== command.id);
      break;
  }
  assertPlan(next, layout);
  return next;
}
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}
export function commit<T>(history: History<T>, next: T): History<T> {
  return {
    past: [...history.past, history.present].slice(-50),
    present: next,
    future: [],
  };
}
export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  return previous === undefined
    ? history
    : {
        past: history.past.slice(0, -1),
        present: previous,
        future: [history.present, ...history.future],
      };
}
export function redo<T>(history: History<T>): History<T> {
  const next = history.future[0];
  return next === undefined
    ? history
    : {
        past: [...history.past, history.present],
        present: next,
        future: history.future.slice(1),
      };
}
