import { describe, expect, it } from 'vitest';
import { emptyPlan } from './floor-plan';
import { createFurniture, furnitureCatalog } from './furniture';
import { occupiedArea, spaceSummary } from './space-analytics';
const room = { widthM: 4, lengthM: 4 };
const item = {
  ...createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, room),
  widthM: 2,
  depthM: 1,
};
describe('space analytics', () => {
  it('measures the union, avoiding overlap double counting and excluding rugs', () => {
    const plan = {
      ...emptyPlan(),
      furniture: [
        item,
        { ...item, id: 'overlap' },
        { ...item, id: 'rug', kind: 'rug' as const, widthM: 4, depthM: 4 },
      ],
    };
    expect(occupiedArea(room, plan)).toBeCloseTo(2, 6);
    expect(occupiedArea(room, emptyPlan())).toBe(0);
  });
  it('handles rotated footprints and changed dimensions with bounded sampling', () => {
    // Centre sampling has boundary error; allow 0.1 m² on this rotated 2 m² footprint.
    expect(
      Math.abs(
        occupiedArea(room, {
          ...emptyPlan(),
          furniture: [{ ...item, rotationDeg: 45 }],
        }) - 2,
      ),
    ).toBeLessThan(0.1);
    const plan = { ...emptyPlan(), furniture: [item] };
    expect(
      spaceSummary(room, plan, { walkableAreaM2: 8, reachableAreaM2: 6 }),
    ).toMatchObject({ occupancyPct: 12.5, usablePct: 50, accessibility: 75 });
    expect(
      spaceSummary({ ...room, widthM: 8 }, plan, {
        walkableAreaM2: 16,
        reachableAreaM2: 16,
      }).occupancyPct,
    ).toBeCloseTo(6.25);
  });
  it('does not invent accessibility when there is no valid origin or clear floor', () => {
    expect(
      spaceSummary(room, emptyPlan(), {
        walkableAreaM2: 0,
        reachableAreaM2: null,
      }).accessibility,
    ).toBeNull();
    expect(
      spaceSummary(room, emptyPlan(), { walkableAreaM2: 0, reachableAreaM2: 0 })
        .accessibility,
    ).toBe(0);
  });
});
