import { describe, expect, it } from 'vitest';
import { emptyPlan, type FloorPlan, type Wall } from '../floor-plan';
import { createFurniture, furnitureCatalog } from '../furniture';
import { analyseWalking, MAX_WALKING_CELLS, walkingGrid } from './engine';
import { defaultWalkingOptions } from './types';
const room = { widthM: 6, lengthM: 4 };
const options = { ...defaultWalkingOptions, widthM: 0.6, cellSizeM: 0.1 };
const partition: Wall = {
  id: 'partition',
  start: { x: 3, y: 0 },
  end: { x: 3, y: 4 },
  thicknessM: 0.15,
};
const plan = (partitions: Wall[] = []): FloorPlan => ({
  ...emptyPlan(),
  partitions,
});
describe('walking-space analysis', () => {
  it('reports bounded floor estimates and a path in an empty room', () => {
    const result = analyseWalking(room, plan(), {
      ...options,
      start: { kind: 'point', point: { x: 1, y: 1 } },
      goal: { x: 5, y: 3 },
    });
    expect(result.startStatus).toBe('valid');
    expect(result.routeStatus).toBe('found');
    expect(result.distanceM).toBeGreaterThan(4);
    expect(result.freeAreaM2).toBeLessThan(24);
    expect(result.reachableAreaM2).toBeCloseTo(result.walkableAreaM2);
    expect(result.walkableAreaM2).toBeLessThan(result.freeAreaM2);
    expect(result.inaccessibleCount).toBe(0);
    expect(result.narrowPassages).toEqual([]);
    expect(result.path.length).toBeGreaterThan(2);
  });
  it('detects disconnected regions behind a solid wall', () => {
    const result = analyseWalking(room, plan([partition]), {
      ...options,
      start: { kind: 'point', point: { x: 1, y: 2 } },
      goal: { x: 5, y: 2 },
    });
    expect(result.componentCount).toBe(2);
    expect(result.inaccessibleCount).toBe(1);
    expect(result.unreachableAreaM2).toBeGreaterThan(0);
    expect(result.routeStatus).toBe('unreachable');
    expect(result.regions).toHaveLength(1);
    expect(result.regions[0]!.point.x).toBeGreaterThan(3);
  });
  it('connects through a sufficiently wide door and rejects a narrower width', () => {
    const document = {
      ...plan([partition]),
      openings: [
        {
          id: 'door',
          wallId: 'partition',
          kind: 'door' as const,
          offsetM: 1.4,
          widthM: 1.2,
          hinge: 'start' as const,
        },
      ],
    };
    const small = analyseWalking(room, document, {
      ...options,
      cellSizeM: 0.05,
      widthM: 0.6,
      start: { kind: 'point', point: { x: 1, y: 2 } },
      goal: { x: 5, y: 2 },
    });
    expect(small.routeStatus).toBe('found');
    const large = analyseWalking(room, document, {
      ...options,
      cellSizeM: 0.05,
      widthM: 1.5,
      start: { kind: 'point', point: { x: 1, y: 2 } },
      goal: { x: 5, y: 2 },
    });
    expect(large.routeStatus).toBe('unreachable');
    expect(large.narrowPassages.some((p) => p.kind === 'door')).toBe(true);
  });
  it('treats windows as walls and rugs as walkable', () => {
    const document = {
      ...plan([partition]),
      openings: [
        {
          id: 'window',
          wallId: 'partition',
          kind: 'window' as const,
          offsetM: 1.4,
          widthM: 1.2,
          hinge: 'start' as const,
        },
      ],
    };
    expect(
      analyseWalking(room, document, {
        ...options,
        start: { kind: 'point', point: { x: 1, y: 2 } },
        goal: { x: 5, y: 2 },
      }).routeStatus,
    ).toBe('unreachable');
    const rug = {
      ...createFurniture(
        furnitureCatalog.find((item) => item.kind === 'rug')!,
        { x: 3, y: 2 },
        room,
      ),
      id: 'rug',
    };
    const base = analyseWalking(room, plan(), options),
      withRug = analyseWalking(room, { ...plan(), furniture: [rug] }, options);
    expect(withRug.states).toEqual(base.states);
  });
  it('routes around rotated furniture instead of through its footprint', () => {
    const item = {
      ...createFurniture(furnitureCatalog[0]!, { x: 3, y: 2 }, room),
      rotationDeg: 45,
    };
    const result = analyseWalking(
      room,
      { ...plan(), furniture: [item] },
      {
        ...options,
        cellSizeM: 0.05,
        start: { kind: 'point', point: { x: 1, y: 2 } },
        goal: { x: 5, y: 2 },
      },
    );
    expect(result.routeStatus).toBe('found');
    expect(result.distanceM).toBeGreaterThan(4.5);
  });
  it('does not silently move blocked/outside starts or targets into another region', () => {
    const document = plan([partition]);
    expect(
      analyseWalking(room, document, {
        ...options,
        start: { kind: 'point', point: { x: 3, y: 2 } },
      }).startStatus,
    ).toBe('blocked');
    const outside = analyseWalking(room, document, {
      ...options,
      start: { kind: 'point', point: { x: -1, y: 2 } },
      goal: { x: 5, y: 2 },
    });
    expect(outside.startStatus).toBe('outside');
    expect(outside.reachableAreaM2).toBeNull();
    expect(outside.inaccessibleCount).toBe(0);
    expect(outside.routeStatus).toBe('start-invalid');
    expect(
      analyseWalking(room, document, { ...options, goal: { x: 3, y: 2 } })
        .routeStatus,
    ).toBe('goal-blocked');
    expect(
      analyseWalking(room, document, { ...options, goal: { x: 99, y: 2 } })
        .routeStatus,
    ).toBe('goal-outside');
  });
  it('supports door origins and verifies entry width and the entire approach', () => {
    const document = {
      ...plan(),
      openings: [
        {
          id: 'entry',
          wallId: 'north',
          kind: 'door' as const,
          offsetM: 2.4,
          widthM: 1.2,
          hinge: 'start' as const,
        },
      ],
    };
    expect(
      analyseWalking(room, document, {
        ...options,
        start: { kind: 'door', id: 'entry', side: 1 },
      }).startStatus,
    ).toBe('valid');
    expect(
      analyseWalking(room, document, {
        ...options,
        widthM: 1.5,
        start: { kind: 'door', id: 'entry', side: 1 },
      }).startStatus,
    ).toBe('entry-too-narrow');
    const obstruction = {
      ...createFurniture(
        furnitureCatalog.find((item) => item.kind === 'plant')!,
        { x: 3, y: 0.25 },
        room,
      ),
      widthM: 0.3,
      depthM: 0.3,
    };
    expect(
      analyseWalking(
        room,
        { ...document, furniture: [obstruction] },
        { ...options, start: { kind: 'door', id: 'entry', side: 1 } },
      ).startStatus,
    ).toBe('entry-blocked');
    expect(
      analyseWalking(room, document, {
        ...options,
        start: { kind: 'door', id: 'missing', side: 1 },
      }).startStatus,
    ).toBe('door-missing');
  });
  it('detects a narrow grid corridor without labeling every wall margin as a passage', () => {
    const narrowRoom = { widthM: 8, lengthM: 5 };
    const document = plan([
      { id: 'a', start: { x: 1, y: 2 }, end: { x: 7, y: 2 }, thicknessM: 0.1 },
      {
        id: 'b',
        start: { x: 1, y: 2.65 },
        end: { x: 7, y: 2.65 },
        thicknessM: 0.1,
      },
    ]);
    const result = analyseWalking(narrowRoom, document, {
      ...options,
      cellSizeM: 0.05,
      widthM: 0.8,
    });
    expect(
      result.narrowPassages.some(
        (p) => p.kind === 'grid' && p.point.y > 2 && p.point.y < 2.65,
      ),
    ).toBe(true);
  });
  it('increases qualified area when the requested width decreases', () => {
    const large = analyseWalking(room, plan(), { ...options, widthM: 1.2 }),
      small = analyseWalking(room, plan(), { ...options, widthM: 0.3 });
    expect(small.walkableAreaM2).toBeGreaterThan(large.walkableAreaM2);
  });
  it('caps grid size, reports coarsening, and rejects invalid configuration', () => {
    const grid = walkingGrid({ widthM: 100, lengthM: 100 }, 0.025);
    expect(grid.cols * grid.rows).toBeLessThanOrEqual(MAX_WALKING_CELLS);
    expect(grid.cellSizeM).toBeGreaterThan(0.025);
    expect(() =>
      analyseWalking(room, plan(), { ...options, widthM: NaN }),
    ).toThrow();
    expect(() =>
      analyseWalking(room, plan(), { ...options, cellSizeM: 0 }),
    ).toThrow();
    expect(() =>
      analyseWalking(room, plan(), { ...options, goal: { x: NaN, y: 1 } }),
    ).toThrow();
  });
  it('preserves the saved document and handles rooms with no clearance-qualified floor', () => {
    const document = plan(),
      before = JSON.stringify(document);
    analyseWalking(room, document, options);
    expect(JSON.stringify(document)).toBe(before);
    const result = analyseWalking({ widthM: 0.5, lengthM: 0.5 }, document, {
      ...options,
      widthM: 1,
    });
    expect(result.startStatus).toBe('no-space');
    expect(result.reachableAreaM2).toBeNull();
    expect(result.path).toHaveLength(0);
  });
});
