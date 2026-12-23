import { validMoney } from './money';
import type { Dimensions, Point } from './floor-plan';
export const furnitureKinds = [
  'sofa',
  'armchair',
  'bed',
  'table',
  'chair',
  'desk',
  'storage',
  'plant',
  'rug',
] as const;
export type FurnitureKind = (typeof furnitureKinds)[number];
export interface FurnitureItem {
  priceCents?: number;
  locked?: boolean;
  id: string;
  catalogId: string;
  name: string;
  kind: FurnitureKind;
  xM: number;
  yM: number;
  widthM: number;
  depthM: number;
  heightM: number;
  rotationDeg: number;
  color: string;
}
export interface CatalogEntry {
  id: string;
  name: string;
  category: 'Living' | 'Bedroom' | 'Dining' | 'Office' | 'Storage' | 'Decor';
  kind: FurnitureKind;
  widthM: number;
  depthM: number;
  heightM: number;
  color: string;
}
/** Representative planning dimensions, not manufacturer product specifications. */
export const furnitureCatalog: readonly CatalogEntry[] = [
  {
    id: 'sofa-three',
    name: 'Three-seat sofa',
    category: 'Living',
    kind: 'sofa',
    widthM: 2.2,
    depthM: 0.95,
    heightM: 0.85,
    color: '#a6b493',
  },
  {
    id: 'sofa-two',
    name: 'Compact loveseat',
    category: 'Living',
    kind: 'sofa',
    widthM: 1.6,
    depthM: 0.9,
    heightM: 0.85,
    color: '#c5b59d',
  },
  {
    id: 'armchair',
    name: 'Lounge armchair',
    category: 'Living',
    kind: 'armchair',
    widthM: 0.85,
    depthM: 0.85,
    heightM: 0.8,
    color: '#bdac92',
  },
  {
    id: 'coffee-table',
    name: 'Coffee table',
    category: 'Living',
    kind: 'table',
    widthM: 1.1,
    depthM: 0.6,
    heightM: 0.4,
    color: '#c4a781',
  },
  {
    id: 'queen-bed',
    name: 'Queen bed frame',
    category: 'Bedroom',
    kind: 'bed',
    widthM: 1.65,
    depthM: 2.15,
    heightM: 1.05,
    color: '#d7cdb8',
  },
  {
    id: 'single-bed',
    name: 'Single bed frame',
    category: 'Bedroom',
    kind: 'bed',
    widthM: 1,
    depthM: 2.05,
    heightM: 0.9,
    color: '#c1c7b1',
  },
  {
    id: 'nightstand',
    name: 'Bedside table',
    category: 'Bedroom',
    kind: 'storage',
    widthM: 0.45,
    depthM: 0.4,
    heightM: 0.55,
    color: '#baa07d',
  },
  {
    id: 'dining-table',
    name: 'Four-person dining table',
    category: 'Dining',
    kind: 'table',
    widthM: 1.4,
    depthM: 0.8,
    heightM: 0.75,
    color: '#b99e79',
  },
  {
    id: 'dining-chair',
    name: 'Dining chair',
    category: 'Dining',
    kind: 'chair',
    widthM: 0.48,
    depthM: 0.52,
    heightM: 0.85,
    color: '#9eac87',
  },
  {
    id: 'writing-desk',
    name: 'Writing desk',
    category: 'Office',
    kind: 'desk',
    widthM: 1.4,
    depthM: 0.7,
    heightM: 0.75,
    color: '#c3ad8b',
  },
  {
    id: 'office-chair',
    name: 'Office chair',
    category: 'Office',
    kind: 'chair',
    widthM: 0.65,
    depthM: 0.65,
    heightM: 1.1,
    color: '#889a85',
  },
  {
    id: 'wardrobe',
    name: 'Double wardrobe',
    category: 'Storage',
    kind: 'storage',
    widthM: 1.2,
    depthM: 0.6,
    heightM: 2.1,
    color: '#b6a185',
  },
  {
    id: 'bookshelf',
    name: 'Low bookshelf',
    category: 'Storage',
    kind: 'storage',
    widthM: 1.2,
    depthM: 0.3,
    heightM: 0.9,
    color: '#c0ab87',
  },
  {
    id: 'plant',
    name: 'Potted plant',
    category: 'Decor',
    kind: 'plant',
    widthM: 0.45,
    depthM: 0.45,
    heightM: 1.1,
    color: '#8ea27a',
  },
  {
    id: 'rug',
    name: 'Area rug',
    category: 'Decor',
    kind: 'rug',
    widthM: 2,
    depthM: 3,
    heightM: 0.01,
    color: '#d8c9ac',
  },
];
export function normalizeRotation(angle: number) {
  return ((angle % 360) + 360) % 360;
}
export function furnitureCorners(
  item: Pick<FurnitureItem, 'xM' | 'yM' | 'widthM' | 'depthM' | 'rotationDeg'>,
): Point[] {
  const angle = (item.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const signs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  return signs.map(([sx, sy]) => {
    const x = (sx * item.widthM) / 2,
      y = (sy * item.depthM) / 2;
    return { x: item.xM + x * cos - y * sin, y: item.yM + x * sin + y * cos };
  });
}
export function halfExtents(
  item: Pick<FurnitureItem, 'widthM' | 'depthM' | 'rotationDeg'>,
): Point {
  const angle = (item.rotationDeg * Math.PI) / 180;
  return {
    x:
      (Math.abs(Math.cos(angle)) * item.widthM +
        Math.abs(Math.sin(angle)) * item.depthM) /
      2,
    y:
      (Math.abs(Math.sin(angle)) * item.widthM +
        Math.abs(Math.cos(angle)) * item.depthM) /
      2,
  };
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function text(value: unknown, max: number): value is string {
  return (
    typeof value === 'string' && value.trim().length > 0 && value.length <= max
  );
}
export function furnitureError(
  room: Dimensions,
  value: unknown,
): string | null {
  if (
    !record(value) ||
    (value.priceCents !== undefined && !validMoney(value.priceCents)) ||
    (value.locked !== undefined && typeof value.locked !== 'boolean') ||
    !text(value.id, 100) ||
    !text(value.catalogId, 100) ||
    !text(value.name, 80) ||
    !furnitureKinds.some((kind) => kind === value.kind) ||
    !finite(value.xM) ||
    !finite(value.yM) ||
    !finite(value.widthM) ||
    !finite(value.depthM) ||
    !finite(value.heightM) ||
    !finite(value.rotationDeg) ||
    value.rotationDeg < 0 ||
    value.rotationDeg >= 360 ||
    typeof value.color !== 'string' ||
    !/^#[0-9a-fA-F]{6}$/.test(value.color)
  )
    return 'Invalid furniture identity, properties, or colour.';
  if (
    value.widthM < 0.1 ||
    value.widthM > 10 ||
    value.depthM < 0.1 ||
    value.depthM > 10 ||
    value.heightM < 0.01 ||
    value.heightM > 5
  )
    return 'Furniture width/depth must be 0.1–10 m and height 0.01–5 m.';
  if (
    furnitureCorners(value as unknown as FurnitureItem).some(
      (p) =>
        p.x < -1e-7 ||
        p.y < -1e-7 ||
        p.x > room.widthM + 1e-7 ||
        p.y > room.lengthM + 1e-7,
    )
  )
    return 'The entire rotated furniture footprint must fit inside the room.';
  return null;
}
/** Snap the centre in world metres, then keep rotated corners inside the room. */
export function positionFurniture<T extends FurnitureItem>(
  item: T,
  target: Point,
  room: Dimensions,
  step?: number,
): T {
  if (
    !Number.isFinite(target.x) ||
    !Number.isFinite(target.y) ||
    (step !== undefined && (!Number.isFinite(step) || step <= 0))
  )
    throw new Error('Invalid placement coordinate or grid size.');
  const extent = halfExtents(item);
  if (extent.x * 2 > room.widthM + 1e-7 || extent.y * 2 > room.lengthM + 1e-7)
    throw new Error(
      'This furniture is too large for the room at its current rotation.',
    );
  const x = step === undefined ? target.x : Math.round(target.x / step) * step;
  const y = step === undefined ? target.y : Math.round(target.y / step) * step;
  return {
    ...item,
    xM: Math.max(extent.x, Math.min(room.widthM - extent.x, x)),
    yM: Math.max(extent.y, Math.min(room.lengthM - extent.y, y)),
  };
}
export function createFurniture(
  entry: CatalogEntry,
  point: Point,
  room: Dimensions,
  step?: number,
): FurnitureItem {
  return positionFurniture(
    {
      id: crypto.randomUUID(),
      catalogId: entry.id,
      name: entry.name,
      kind: entry.kind,
      widthM: entry.widthM,
      depthM: entry.depthM,
      heightM: entry.heightM,
      color: entry.color,
      xM: 0,
      yM: 0,
      rotationDeg: 0,
    },
    point,
    room,
    step,
  );
}
export function duplicateFurniture(
  item: FurnitureItem,
  room: Dimensions,
  step?: number,
): FurnitureItem {
  return positionFurniture(
    {
      ...item,
      id: crypto.randomUUID(),
      name: `${item.name.slice(0, 73)} (copy)`,
    },
    { x: item.xM + (step ?? 0.2), y: item.yM + (step ?? 0.2) },
    room,
    step,
  );
}
/** A dragged lower-right resize handle is projected into the object's local axes. */
export function resizeFurnitureFromCorner(
  item: FurnitureItem,
  corner: Point,
  step?: number,
): FurnitureItem {
  const angle = (item.rotationDeg * Math.PI) / 180,
    dx = corner.x - item.xM,
    dy = corner.y - item.yM;
  let widthM = 2 * (dx * Math.cos(angle) + dy * Math.sin(angle)),
    depthM = 2 * (-dx * Math.sin(angle) + dy * Math.cos(angle));
  if (step !== undefined) {
    widthM = Math.round(widthM / step) * step;
    depthM = Math.round(depthM / step) * step;
  }
  return { ...item, widthM, depthM };
}
export function clientToFurniturePoint(
  client: Point,
  bounds: { left: number; top: number },
  view: { x: number; y: number; scale: number },
): Point {
  return {
    x: (client.x - bounds.left - view.x) / view.scale,
    y: (client.y - bounds.top - view.y) / view.scale,
  };
}
