import { describe, expect, it } from 'vitest';
import { furnitureCorners } from '../furniture';
import { polygonGap, preparePolygon, sat, segmentRectangle } from './geometry';
const box = (x: number, y: number, width: number, depth: number, angle = 0) =>
  furnitureCorners({
    xM: x,
    yM: y,
    widthM: width,
    depthM: depth,
    rotationDeg: angle,
  });
describe('convex SAT', () => {
  it('rejects separated axis-aligned polygons and detects positive penetration', () => {
    expect(sat(box(0, 0, 2, 2), box(3, 0, 2, 2))).toBeNull();
    const hit = sat(box(0, 0, 2, 2), box(1.5, 0, 2, 2));
    expect(hit?.depthM).toBeCloseTo(0.5);
    expect(hit?.translation.x).toBeCloseTo(-0.5);
  });
  it('uses rotated edge normals rather than overlapping AABBs', () => {
    const a = box(0, 0, 3, 0.1, 45),
      b = box(-0.212132, 0.212132, 3, 0.1, 45);
    const boundsA = preparePolygon(a).bounds,
      boundsB = preparePolygon(b).bounds;
    expect(boundsA.maxX).toBeGreaterThan(boundsB.minX);
    expect(boundsA.maxY).toBeGreaterThan(boundsB.minY);
    expect(sat(a, b)).toBeNull();
    expect(polygonGap(a, b).distanceM).toBeCloseTo(0.2, 5);
    expect(sat(a, box(0.01, 0.01, 3, 0.1, 45))).not.toBeNull();
  });
  it('handles containment with an actual exit translation', () => {
    const inner = box(0, 0, 1, 1),
      outer = box(0, 0, 4, 4);
    const hit = sat(inner, outer)!;
    expect(hit.depthM).toBeCloseTo(2.5);
    const moved = inner.map((p) => ({
      x: p.x + hit.translation.x,
      y: p.y + hit.translation.y,
    }));
    expect(sat(moved, outer)).toBeNull();
    expect(sat(outer, inner)?.depthM).toBeCloseTo(2.5);
  });
  it('treats exact edge/corner contact and sub-tolerance noise as non-penetration', () => {
    const a = box(0, 0, 2, 2);
    expect(sat(a, box(2, 0, 2, 2))).toBeNull();
    expect(sat(a, box(2, 2, 2, 2))).toBeNull();
    expect(sat(a, box(2 - 1e-9, 0, 2, 2))).toBeNull();
    expect(sat(a, box(2 - 1e-5, 0, 2, 2))).not.toBeNull();
  });
  it('supports identical polygons, reversed winding and translated coordinates', () => {
    const a = box(-3, -2, 2, 1, 33),
      b = box(-2.9, -1.9, 2, 1, 70);
    const hit = sat(a, b)!;
    expect(sat([...a].reverse(), b)?.depthM).toBeCloseTo(hit.depthM);
    const shift = (polygon: typeof a) =>
      polygon.map((p) => ({ x: p.x + 100, y: p.y - 70 }));
    expect(sat(shift(a), shift(b))?.depthM).toBeCloseTo(hit.depthM);
    expect(sat(a, a)?.depthM).toBeCloseTo(1);
  });
  it('rejects degenerate and non-finite input', () => {
    expect(() =>
      sat(
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
        box(0, 0, 1, 1),
      ),
    ).toThrow();
    expect(() =>
      preparePolygon([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ]),
    ).toThrow(/degenerate/);
    expect(() =>
      preparePolygon([
        { x: 0, y: 0 },
        { x: NaN, y: 1 },
        { x: 2, y: 0 },
      ]),
    ).toThrow(/finite/);
  });
});
describe('Euclidean clearance and wall rectangles', () => {
  it('measures a diagonal nearest-point gap, not the largest axis gap', () => {
    const gap = polygonGap(box(0.5, 0.5, 1, 1), box(1.8, 1.9, 1, 1));
    expect(gap.distanceM).toBeCloseTo(0.5);
    expect(gap.onA).toEqual({ x: 1, y: 1 });
    expect(gap.onB.x).toBeCloseTo(1.3);
    expect(gap.onB.y).toBeCloseTo(1.4);
  });
  it('returns zero for touching and overlapping polygons', () => {
    expect(polygonGap(box(0, 0, 2, 2), box(2, 0, 2, 2)).distanceM).toBe(0);
    expect(polygonGap(box(0, 0, 2, 2), box(0, 0, 1, 1)).distanceM).toBe(0);
  });
  it('includes real thickness for diagonal walls', () => {
    const polygon = segmentRectangle({ x: 1, y: 1 }, { x: 4, y: 4 }, 0.2);
    expect(sat(polygon, box(2, 2, 0.3, 0.3))).not.toBeNull();
    expect(sat(polygon, box(2, 3, 0.2, 0.2))).toBeNull();
    expect(() =>
      segmentRectangle({ x: 0, y: 0 }, { x: 0, y: 0 }, 0.2),
    ).toThrow();
  });
});
