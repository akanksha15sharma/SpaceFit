import {
  assertPlan,
  distance,
  getWalls,
  pointAt,
  type Dimensions,
  type FloorPlan,
  type Opening,
  type Point,
  type Wall,
} from './floor-plan';
import { openingElevation, roomHeight } from './room-elevation';
import type { FurnitureItem } from './furniture';
export type Vec3 = [number, number, number];
export type SceneEntity = {
  kind: 'wall' | 'opening' | 'furniture';
  id: string;
};
export type MaterialKind =
  | 'plaster'
  | 'wood'
  | 'fabric'
  | 'metal'
  | 'glass'
  | 'leaf'
  | 'ceramic'
  | 'rug';
export type ShapeKind = 'box' | 'rounded' | 'cylinder' | 'sphere';
export interface ScenePart {
  id: string;
  entity: SceneEntity;
  position: Vec3;
  size: Vec3;
  yaw: number;
  material: MaterialKind;
  color: string;
  shape: ShapeKind;
}
export interface SceneBounds {
  entity: SceneEntity;
  position: Vec3;
  size: Vec3;
  yaw: number;
}
export interface WallSlab {
  offsetM: number;
  lengthM: number;
  bottomM: number;
  heightM: number;
}
export interface RoomSceneModel {
  parts: ScenePart[];
  bounds: SceneBounds[];
  widthM: number;
  lengthM: number;
  heightM: number;
}
const EPS = 1e-7;
/** Centre the floor at the origin. 2D +Y (south) becomes 3D +Z; elevation becomes +Y. */
export function planToScene(
  room: Dimensions,
  point: Point,
  elevation = 0,
): Vec3 {
  return [point.x - room.widthM / 2, elevation, point.y - room.lengthM / 2];
}
export function sceneToPlan(room: Dimensions, point: Vec3): Point {
  return { x: point[0] + room.widthM / 2, y: point[2] + room.lengthM / 2 };
}
export const planYaw = (degrees: number) => (-degrees * Math.PI) / 180;
export function wallSlabs(
  wall: Wall,
  openings: Opening[],
  height: number,
): WallSlab[] {
  const result: WallSlab[] = [];
  let cursor = 0;
  const total = distance(wall.start, wall.end);
  const add = (
    offsetM: number,
    lengthM: number,
    bottomM: number,
    heightM: number,
  ) => {
    if (lengthM > EPS && heightM > EPS)
      result.push({ offsetM, lengthM, bottomM, heightM });
  };
  for (const opening of openings
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offsetM - b.offsetM)) {
    const offset = Math.max(0, opening.offsetM),
      end = Math.min(total, opening.offsetM + opening.widthM),
      elevation = openingElevation(height, opening);
    add(cursor, offset - cursor, 0, height);
    add(offset, end - offset, 0, elevation.bottomM);
    add(offset, end - offset, elevation.topM, height - elevation.topM);
    cursor = end;
  }
  add(cursor, total - cursor, 0, height);
  return result;
}
export interface LocalPart {
  position: Vec3;
  size: Vec3;
  material: MaterialKind;
  shape?: ShapeKind;
  color?: string;
}
/** Normalized envelopes: X/Z are -0.5..0.5; Y is 0..1. Each model fits its stored dimensions. */
export function furnitureParts(kind: FurnitureItem['kind']): LocalPart[] {
  const box = (
    position: Vec3,
    size: Vec3,
    material: MaterialKind,
    shape: ShapeKind = 'box',
    color?: string,
  ): LocalPart => ({
    position,
    size,
    material,
    shape,
    ...(color ? { color } : {}),
  });
  const legs = (top: number, material: MaterialKind = 'wood') =>
    [-1, 1].flatMap((x) =>
      [-1, 1].map((z) =>
        box([x * 0.37, top / 2, z * 0.36], [0.09, top, 0.09], material),
      ),
    );
  switch (kind) {
    case 'sofa':
    case 'armchair':
      return [
        ...legs(0.15),
        box([0, 0.32, 0], [1, 0.34, 1], 'fabric', 'rounded'),
        box([0, 0.75, -0.41], [1, 0.5, 0.18], 'fabric', 'rounded'),
        box([-0.44, 0.56, 0.03], [0.12, 0.38, 0.94], 'fabric', 'rounded'),
        box([0.44, 0.56, 0.03], [0.12, 0.38, 0.94], 'fabric', 'rounded'),
        ...(kind === 'sofa' ? [-1, 0, 1] : [0]).map((x) =>
          box(
            [x * (0.75 / 3), 0.54, 0.06],
            [kind === 'sofa' ? 0.24 : 0.74, 0.12, 0.7],
            'fabric',
            'rounded',
          ),
        ),
      ];
    case 'bed':
      return [
        ...legs(0.08),
        box([0, 0.16, 0], [1, 0.16, 1], 'wood'),
        box(
          [0, 0.36, 0.02],
          [0.94, 0.24, 0.94],
          'fabric',
          'rounded',
          '#e6e1d6',
        ),
        box([0, 0.54, -0.3], [0.8, 0.12, 0.22], 'fabric', 'rounded', '#f6f2e8'),
        box([0, 0.5, -0.46], [1, 1, 0.08], 'wood'),
      ];
    case 'table':
      return [...legs(0.9), box([0, 0.95, 0], [1, 0.1, 1], 'wood', 'rounded')];
    case 'desk':
      return [
        ...legs(0.92, 'metal'),
        box([0, 0.96, 0], [1, 0.08, 1], 'wood'),
        box([0, 0.7, -0.4], [0.8, 0.3, 0.06], 'wood'),
      ];
    case 'chair':
      return [
        ...legs(0.39),
        box([0, 0.45, 0.05], [1, 0.12, 0.9], 'fabric', 'rounded'),
        box([0, 0.75, -0.44], [1, 0.5, 0.12], 'fabric', 'rounded'),
      ];
    case 'storage':
      return [
        ...legs(0.04, 'metal'),
        box([0, 0.52, -0.03], [1, 0.96, 0.94], 'wood'),
        ...[-1, 1].map((x) =>
          box([x * 0.25, 0.52, 0.45], [0.48, 0.94, 0.02], 'wood'),
        ),
        ...[-1, 1].map((x) =>
          box([x * 0.06, 0.55, 0.485], [0.025, 0.08, 0.03], 'metal'),
        ),
      ];
    case 'plant':
      return [
        box([0, 0.175, 0], [0.6, 0.35, 0.6], 'ceramic', 'cylinder', '#b9a38b'),
        box([-0.15, 0.7, -0.1], [0.7, 0.5, 0.8], 'leaf', 'sphere', '#6d8b58'),
        box([0.15, 0.8, 0.1], [0.7, 0.4, 0.8], 'leaf', 'sphere', '#8ca16d'),
      ];
    case 'rug':
      return [
        box([0, 0.425, 0], [1, 0.85, 1], 'rug'),
        box([0, 0.925, 0], [0.85, 0.15, 0.85], 'rug', 'box', '#d4c7ad'),
      ];
  }
}
function scaledFurniture(item: FurnitureItem, room: Dimensions): ScenePart[] {
  const yaw = planYaw(item.rotationDeg),
    cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  const origin = planToScene(room, { x: item.xM, y: item.yM });
  return furnitureParts(item.kind).map((part, index) => {
    const [x, y, z] = part.position,
      dx = x * item.widthM,
      dz = z * item.depthM;
    return {
      id: `${item.id}-part-${index}`,
      entity: { kind: 'furniture', id: item.id },
      position: [
        origin[0] + dx * cos + dz * sin,
        y * item.heightM,
        origin[2] - dx * sin + dz * cos,
      ],
      size: [
        part.size[0] * item.widthM,
        part.size[1] * item.heightM,
        part.size[2] * item.depthM,
      ],
      yaw,
      material: part.material,
      color: part.color ?? item.color,
      shape: part.shape ?? 'box',
    };
  });
}
export function buildRoomScene(
  room: Dimensions,
  plan: FloorPlan,
  doorAngleDeg = 70,
): RoomSceneModel {
  assertPlan(room, plan);
  if (!Number.isFinite(doorAngleDeg) || doorAngleDeg < 0 || doorAngleDeg > 90)
    throw new Error('Door preview angle must be 0–90 degrees.');
  const height = roomHeight(room),
    parts: ScenePart[] = [],
    bounds: SceneBounds[] = [];
  const add = (
    id: string,
    entity: SceneEntity,
    wall: Wall,
    x: number,
    y: number,
    z: number,
    size: Vec3,
    material: MaterialKind,
    color: string,
    yawOffset = 0,
  ) => {
    const point = pointAt(wall, x),
      length = distance(wall.start, wall.end),
      normal = {
        x: -(wall.end.y - wall.start.y) / length,
        y: (wall.end.x - wall.start.x) / length,
      };
    parts.push({
      id,
      entity,
      position: planToScene(
        room,
        { x: point.x + normal.x * z, y: point.y + normal.y * z },
        y,
      ),
      size,
      yaw:
        -Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x) +
        yawOffset,
      material,
      color,
      shape: 'box',
    });
  };
  for (const wall of getWalls(room, plan)) {
    const entity: SceneEntity = { kind: 'wall', id: wall.id },
      length = distance(wall.start, wall.end),
      yaw = -Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);
    bounds.push({
      entity,
      position: planToScene(room, pointAt(wall, length / 2), height / 2),
      size: [length, height, wall.thicknessM],
      yaw,
    });
    wallSlabs(wall, plan.openings, height).forEach((slab, index) =>
      add(
        `${wall.id}-slab-${index}`,
        entity,
        wall,
        slab.offsetM + slab.lengthM / 2,
        slab.bottomM + slab.heightM / 2,
        0,
        [slab.lengthM, slab.heightM, wall.thicknessM],
        'plaster',
        '#eeeae1',
      ),
    );
    for (const opening of plan.openings.filter((o) => o.wallId === wall.id)) {
      const entity: SceneEntity = { kind: 'opening', id: opening.id },
        elevation = openingElevation(height, opening),
        w = opening.widthM,
        h = elevation.heightM,
        mid = opening.offsetM + w / 2;
      bounds.push({
        entity,
        position: planToScene(
          room,
          pointAt(wall, mid),
          elevation.bottomM + h / 2,
        ),
        size: [w, h, wall.thicknessM + 0.025],
        yaw,
      });
      if (opening.kind === 'window') {
        add(
          `${opening.id}-glass`,
          entity,
          wall,
          mid,
          elevation.bottomM + h / 2,
          0,
          [Math.max(0.1, w - 0.06), Math.max(0.1, h - 0.06), 0.015],
          'glass',
          '#bdd8d2',
        );
        for (const sign of [-1, 1]) {
          add(
            `${opening.id}-frame-x${sign}`,
            entity,
            wall,
            mid + sign * (w / 2 - 0.015),
            elevation.bottomM + h / 2,
            0,
            [0.03, h, wall.thicknessM * 0.55],
            'wood',
            '#f2eee4',
          );
          add(
            `${opening.id}-frame-y${sign}`,
            entity,
            wall,
            mid,
            elevation.bottomM + h / 2 + sign * (h / 2 - 0.015),
            0,
            [w, 0.03, wall.thicknessM * 0.55],
            'wood',
            '#f2eee4',
          );
        }
        add(
          `${opening.id}-mullion`,
          entity,
          wall,
          mid,
          elevation.bottomM + h / 2,
          0,
          [0.025, h, 0.025],
          'wood',
          '#f2eee4',
        );
      } else {
        const angle = (doorAngleDeg * Math.PI) / 180,
          sign = opening.hinge === 'start' ? 1 : -1,
          hinge = opening.offsetM + (opening.hinge === 'end' ? w : 0),
          leafW = w - 0.01,
          leafH = h - 0.01,
          leafYaw = opening.hinge === 'start' ? -angle : angle;
        add(
          `${opening.id}-leaf`,
          entity,
          wall,
          hinge + ((sign * leafW) / 2) * Math.cos(angle),
          0.005 + leafH / 2,
          (leafW / 2) * Math.sin(angle),
          [leafW, leafH, 0.035],
          'wood',
          '#b49a74',
          leafYaw,
        );
        // Jamb profiles stay within the architectural opening; the wall cutout retains the exact stored width.
        for (const side of [-1, 1])
          add(
            `${opening.id}-jamb${side}`,
            entity,
            wall,
            mid + side * (w / 2 - 0.012),
            h / 2,
            0,
            [0.024, h, wall.thicknessM * 0.7],
            'wood',
            '#d8c7ab',
          );
      }
    }
  }
  for (const item of plan.furniture ?? []) {
    parts.push(...scaledFurniture(item, room));
    bounds.push({
      entity: { kind: 'furniture', id: item.id },
      position: planToScene(room, { x: item.xM, y: item.yM }, item.heightM / 2),
      size: [item.widthM, item.heightM, item.depthM],
      yaw: planYaw(item.rotationDeg),
    });
  }
  return {
    parts,
    bounds,
    widthM: room.widthM,
    lengthM: room.lengthM,
    heightM: height,
  };
}
export type CameraPreset = 'perspective' | 'top';
export function cameraPose(
  room: Dimensions,
  aspect: number,
  preset: CameraPreset,
): { position: Vec3; target: Vec3; near: number; far: number } {
  const height = roomHeight(room),
    radius = Math.hypot(room.widthM / 2, room.lengthM / 2, height * 0.65),
    target: Vec3 = [0, height * 0.35, 0],
    vertical = Math.PI / 8,
    horizontal = Math.atan(Math.tan(vertical) * Math.max(0.1, aspect)),
    distance = (radius / Math.sin(Math.min(vertical, horizontal))) * 1.15;
  const vector: Vec3 = preset === 'top' ? [0, 1, 0.005] : [1, 0.9, 1.15],
    length = Math.hypot(...vector);
  return {
    target,
    position: [
      target[0] + (vector[0] / length) * distance,
      target[1] + (vector[1] / length) * distance,
      target[2] + (vector[2] / length) * distance,
    ],
    near: Math.max(0.01, radius / 1000),
    far: distance + radius * 8,
  };
}
