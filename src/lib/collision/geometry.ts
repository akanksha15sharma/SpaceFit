import type { Point } from '../floor-plan';
export const EPSILON = 1e-7;
export type Polygon = readonly Point[];
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
export interface PreparedPolygon {
  vertices: Polygon;
  axes: Point[];
  bounds: Bounds;
}
export interface Penetration {
  depthM: number;
  translation: Point;
}
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
export function preparePolygon(vertices: Polygon): PreparedPolygon {
  if (
    vertices.length < 3 ||
    vertices.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))
  )
    throw new Error('Collision polygons need at least three finite vertices.');
  const axes: Point[] = [];
  let area = 0;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i]!,
      b = vertices[(i + 1) % vertices.length]!;
    area += a.x * b.y - b.x * a.y;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      length = Math.hypot(dx, dy);
    if (length <= EPSILON) continue;
    const axis = { x: -dy / length, y: dx / length };
    if (
      !axes.some(
        (other) => Math.abs(other.x * axis.y - other.y * axis.x) < 1e-12,
      )
    )
      axes.push(axis);
  }
  if (Math.abs(area) < 1e-12 || axes.length < 2)
    throw new Error('Collision polygons cannot be degenerate.');
  return {
    vertices,
    axes,
    bounds: {
      minX: Math.min(...vertices.map((p) => p.x)),
      minY: Math.min(...vertices.map((p) => p.y)),
      maxX: Math.max(...vertices.map((p) => p.x)),
      maxY: Math.max(...vertices.map((p) => p.y)),
    },
  };
}
export function boundsNear(a: Bounds, b: Bounds, margin = 0): boolean {
  return (
    a.maxX + margin >= b.minX - EPSILON &&
    b.maxX + margin >= a.minX - EPSILON &&
    a.maxY + margin >= b.minY - EPSILON &&
    b.maxY + margin >= a.minY - EPSILON
  );
}
function projection(polygon: Polygon, axis: Point): [number, number] {
  let min = Infinity,
    max = -Infinity;
  for (const point of polygon) {
    const value = dot(point, axis);
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return [min, max];
}
/** Convex SAT. Translation moves A out of B; touching edges are not penetration. */
export function preparedSAT(
  a: PreparedPolygon,
  b: PreparedPolygon,
): Penetration | null {
  if (!boundsNear(a.bounds, b.bounds)) return null;
  let depth = Infinity,
    translation: Point = { x: 0, y: 0 };
  for (const axis of [...a.axes, ...b.axes]) {
    const [aMin, aMax] = projection(a.vertices, axis),
      [bMin, bMax] = projection(b.vertices, axis);
    if (aMax <= bMin + EPSILON || bMax <= aMin + EPSILON) return null;
    // Signed exit distances also handle one interval completely containing another.
    const negative = bMin - aMax,
      positive = bMax - aMin;
    const exit = Math.abs(negative) < Math.abs(positive) ? negative : positive;
    if (Math.abs(exit) < depth) {
      depth = Math.abs(exit);
      translation = { x: axis.x * exit, y: axis.y * exit };
    }
  }
  return { depthM: depth, translation };
}
export function sat(a: Polygon, b: Polygon): Penetration | null {
  return preparedSAT(preparePolygon(a), preparePolygon(b));
}
export function closestOnSegment(point: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared,
          ),
        );
  return { x: a.x + t * dx, y: a.y + t * dy };
}
export interface PolygonGap {
  distanceM: number;
  onA: Point;
  onB: Point;
}
/** Euclidean boundary distance for non-penetrating convex polygons (not a SAT projection gap). */
export function separatedGap(a: Polygon, b: Polygon): PolygonGap {
  let best: PolygonGap = { distanceM: Infinity, onA: a[0]!, onB: b[0]! };
  for (let side = 0; side < 2; side++) {
    const points = side === 0 ? a : b,
      edges = side === 0 ? b : a;
    for (const point of points)
      for (let i = 0; i < edges.length; i++) {
        const nearest = closestOnSegment(
          point,
          edges[i]!,
          edges[(i + 1) % edges.length]!,
        );
        const distanceM = Math.hypot(point.x - nearest.x, point.y - nearest.y);
        if (distanceM < best.distanceM)
          best = {
            distanceM,
            onA: side === 0 ? point : nearest,
            onB: side === 0 ? nearest : point,
          };
      }
  }
  return best;
}
export function polygonGap(a: Polygon, b: Polygon): PolygonGap {
  if (sat(a, b)) return { distanceM: 0, onA: a[0]!, onB: a[0]! };
  return separatedGap(a, b);
}
export function segmentRectangle(
  a: Point,
  b: Point,
  thickness: number,
): Point[] {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    length = Math.hypot(dx, dy);
  if (length <= EPSILON || !Number.isFinite(thickness) || thickness <= 0)
    throw new Error('A wall collider needs positive length and thickness.');
  const nx = ((-dy / length) * thickness) / 2,
    ny = ((dx / length) * thickness) / 2;
  return [
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
    { x: b.x - nx, y: b.y - ny },
    { x: a.x - nx, y: a.y - ny },
  ];
}
