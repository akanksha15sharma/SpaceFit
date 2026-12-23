import { describe, expect, it } from 'vitest';
import {
  emptyPlan,
  getWalls,
  type FloorPlan,
  type Opening,
  type Wall,
} from '../floor-plan';
import type { FurnitureItem } from '../furniture';
import { detectConflicts, doorZones } from './engine';
import { preparePolygon, sat } from './geometry';
const room = { widthM: 8, lengthM: 8 };
const options = { clearanceM: 0.6, doorApproachM: 0.3 };
const item = (
  id: string,
  xM: number,
  yM: number,
  properties: Partial<FurnitureItem> = {},
): FurnitureItem => ({
  id,
  catalogId: 'custom',
  name: id,
  kind: 'table',
  xM,
  yM,
  widthM: 1,
  depthM: 1,
  heightM: 0.7,
  rotationDeg: 0,
  color: '#aabbcc',
  ...properties,
});
const plan = (
  furniture: FurnitureItem[] = [],
  partitions: Wall[] = [],
  openings: Opening[] = [],
): FloorPlan => ({ ...emptyPlan(), furniture, partitions, openings });
const door: Opening = {
  id: 'door',
  wallId: 'north',
  kind: 'door',
  offsetM: 1,
  widthM: 1,
  hinge: 'start',
};
const wall = (
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Wall => ({
  id,
  start: { x: x1, y: y1 },
  end: { x: x2, y: y2 },
  thicknessM: 0.12,
});
describe('furniture overlaps and clearance', () => {
  it('emits one stable overlap per pair with a usable separation vector', () => {
    const a = item('a', 3, 3),
      b = item('b', 3.7, 3);
    const conflicts = detectConflicts(room, plan([b, a]), options).filter(
      (c) => c.kind === 'furniture-overlap',
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.entities.map((ref) => ref.id)).toEqual(['a', 'b']);
    expect(conflicts[0]?.depthM).toBeCloseTo(0.3);
    expect(conflicts[0]?.translation?.x).toBeCloseTo(-0.3);
    expect(detectConflicts(room, plan([a, b]), options)).toEqual(
      detectConflicts(room, plan([b, a]), options),
    );
  });
  it('does not confuse rotated bounding-box overlap with a collision', () => {
    const conflicts = detectConflicts(
      room,
      plan([
        item('a', 3, 3, { widthM: 3, depthM: 0.1, rotationDeg: 45 }),
        item('b', 2.787868, 3.212132, {
          widthM: 3,
          depthM: 0.1,
          rotationDeg: 45,
        }),
      ]),
      { ...options, clearanceM: 0 },
    );
    expect(
      conflicts.filter((c) => c.kind === 'furniture-overlap'),
    ).toHaveLength(0);
  });
  it('reports true nearest-edge clearance and respects exact thresholds', () => {
    const a = item('a', 2, 2),
      b = item('b', 3.3, 3.4);
    const c = detectConflicts(room, plan([a, b]), options).find(
      (c) => c.kind === 'clearance',
    );
    expect(c?.gapM).toBeCloseTo(0.5);
    expect(c?.requiredM).toBe(0.6);
    expect(
      detectConflicts(room, plan([a, b]), {
        ...options,
        clearanceM: 0.5,
      }).filter((c) => c.kind === 'clearance'),
    ).toHaveLength(0);
  });
  it('warns about touching furniture clearance, suppresses duplicate gap warnings for penetration', () => {
    expect(
      detectConflicts(
        room,
        plan([item('a', 2, 2), item('b', 3, 2)]),
        options,
      ).filter((c) => c.kind === 'clearance'),
    ).toHaveLength(1);
    const overlapping = detectConflicts(
      room,
      plan([item('a', 2, 2), item('b', 2.5, 2)]),
      options,
    );
    expect(overlapping.some((c) => c.kind === 'furniture-overlap')).toBe(true);
    expect(overlapping.some((c) => c.kind === 'clearance')).toBe(false);
  });
  it('excludes rugs from furniture spacing and door blockage', () => {
    const conflicts = detectConflicts(
      room,
      plan(
        [
          item('sofa', 2, 2),
          item('rug', 2, 2, { kind: 'rug' }),
          item('door-rug', 1.5, 0.5, { kind: 'rug', widthM: 0.3, depthM: 0.3 }),
        ],
        [],
        [door],
      ),
      options,
    );
    expect(
      conflicts.filter(
        (c) =>
          c.kind === 'furniture-overlap' ||
          c.kind === 'clearance' ||
          c.kind === 'door-blocked',
      ),
    ).toHaveLength(0);
  });
  it('can disable the advisory gap without suppressing physical overlaps', () => {
    const conflicts = detectConflicts(
      room,
      plan([item('a', 2, 2), item('b', 2.5, 2), item('c', 3.7, 2)]),
      { ...options, clearanceM: 0 },
    );
    expect(conflicts.some((c) => c.kind === 'furniture-overlap')).toBe(true);
    expect(conflicts.some((c) => c.kind === 'clearance')).toBe(false);
  });
});
describe('walls and passable openings', () => {
  it('detects furniture intersecting a thick diagonal wall and perimeter thickness', () => {
    const partition = wall('diagonal', 1, 1, 6, 6);
    const conflicts = detectConflicts(
      room,
      plan([item('crossing', 3, 3), item('edge', 0.5, 6)], [partition]),
      options,
    );
    expect(
      conflicts.some(
        (c) =>
          c.kind === 'furniture-wall' &&
          c.entities[0].id === 'crossing' &&
          c.entities[1].id === 'diagonal',
      ),
    ).toBe(true);
    expect(
      conflicts.some(
        (c) =>
          c.kind === 'furniture-wall' &&
          c.entities[0].id === 'edge' &&
          c.entities[1].id === 'west',
      ),
    ).toBe(true);
  });
  it('leaves door apertures open but treats windows as solid at floor level', () => {
    const furniture = item('piece', 1.5, 0.08, { widthM: 0.3, depthM: 0.1 });
    const withDoor = detectConflicts(
      room,
      plan([furniture], [], [door]),
      options,
    );
    expect(
      withDoor.some(
        (c) => c.kind === 'furniture-wall' && c.entities[1].id === 'north',
      ),
    ).toBe(false);
    expect(withDoor.some((c) => c.kind === 'door-blocked')).toBe(true);
    const withWindow = detectConflicts(
      room,
      plan([furniture], [], [{ ...door, kind: 'window' }]),
      options,
    );
    expect(
      withWindow.some(
        (c) => c.kind === 'furniture-wall' && c.entities[1].id === 'north',
      ),
    ).toBe(true);
    expect(withWindow.some((c) => c.kind === 'door-blocked')).toBe(false);
  });
  it('ignores sub-tolerance wall slivers beside valid door offsets', () => {
    for (const offsetM of [1e-9, 7 - 1e-9])
      expect(() =>
        detectConflicts(room, plan([], [], [{ ...door, offsetM }]), options),
      ).not.toThrow();
  });
  it('detects crossing/duplicate walls while accepting corner and T-joints', () => {
    const crossing = detectConflicts(
      room,
      plan([], [wall('a', 1, 3, 6, 3), wall('b', 3, 1, 3, 6)]),
      options,
    );
    expect(crossing.filter((c) => c.kind === 'wall-crossing')).toHaveLength(1);
    const tee = detectConflicts(
      room,
      plan([], [wall('a', 1, 3, 6, 3), wall('b', 3, 1, 3, 3)]),
      options,
    );
    expect(tee.filter((c) => c.kind === 'wall-crossing')).toHaveLength(0);
    const duplicate = detectConflicts(
      room,
      plan([], [wall('a', 1, 3, 6, 3), wall('b', 1, 3, 6, 3)]),
      options,
    );
    expect(duplicate.filter((c) => c.kind === 'wall-crossing')).toHaveLength(1);
    expect(detectConflicts(room, emptyPlan(), options)).toEqual([]);
  });
  it('does not report wall crossing through a door gap', () => {
    const partition = wall('a', 1, 4, 7, 4),
      other = wall('b', 4, 2, 4, 6);
    const opening = { ...door, wallId: 'a', offsetM: 2.5, widthM: 1 };
    const conflicts = detectConflicts(
      room,
      plan([], [partition, other], [opening]),
      options,
    );
    expect(conflicts.some((c) => c.kind === 'wall-crossing')).toBe(false);
    expect(
      conflicts.some(
        (c) => c.kind === 'door-blocked' && c.entities[1].id === 'b',
      ),
    ).toBe(true);
  });
});
describe('door swing and approach', () => {
  it('detects a swing obstruction while avoiding the empty corner of the quarter-disc AABB', () => {
    const blocked = detectConflicts(
      room,
      plan(
        [item('inside', 1.15, 0.75, { widthM: 0.1, depthM: 0.1 })],
        [],
        [door],
      ),
      options,
    );
    expect(blocked.find((c) => c.kind === 'door-blocked')?.doorArea).toBe(
      'swing',
    );
    const outside = detectConflicts(
      room,
      plan(
        [item('outside', 1.9, 0.9, { widthM: 0.1, depthM: 0.1 })],
        [],
        [door],
      ),
      options,
    );
    expect(outside.some((c) => c.kind === 'door-blocked')).toBe(false);
  });
  it('checks approach on both sides of an interior wall', () => {
    const partition = wall('partition', 3, 1, 3, 6);
    const interiorDoor = { ...door, wallId: 'partition', offsetM: 1 };
    const furniture = item('behind', 3.25, 2.5, { widthM: 0.1, depthM: 0.1 });
    const conflicts = detectConflicts(
      room,
      plan([furniture], [partition], [interiorDoor]),
      options,
    );
    expect(conflicts.find((c) => c.kind === 'door-blocked')?.doorArea).toBe(
      'approach',
    );
    expect(
      detectConflicts(room, plan([furniture], [partition], [interiorDoor]), {
        ...options,
        doorApproachM: 0,
      }).some((c) => c.kind === 'door-blocked'),
    ).toBe(false);
  });
  it('rotates door zones with the wall and respects the hinge', () => {
    const east = getWalls(room, emptyPlan()).find((w) => w.id === 'east')!;
    const zones = doorZones(east, { ...door, wallId: 'east' }, 0.3);
    expect(preparePolygon(zones.swing).bounds.maxX).toBeCloseTo(8);
    expect(preparePolygon(zones.swing).bounds.minX).toBeCloseTo(7, 3);
    const north = getWalls(room, emptyPlan())[0]!;
    const first = doorZones(north, door, 0.3),
      second = doorZones(north, { ...door, hinge: 'end' }, 0.3);
    const obstacle = [
      { x: 1.04, y: 0.85 },
      { x: 1.14, y: 0.85 },
      { x: 1.14, y: 0.95 },
      { x: 1.04, y: 0.95 },
    ];
    expect(sat(first.swing, obstacle)).not.toBeNull();
    expect(sat(second.swing, obstacle)).toBeNull();
  });
  it('detects a wall that obstructs the swing, without counting the attached wall itself', () => {
    const conflicts = detectConflicts(
      room,
      plan([], [wall('blocker', 1.4, 0.1, 1.4, 1.2)], [door]),
      options,
    );
    expect(
      conflicts.some(
        (c) => c.kind === 'door-blocked' && c.entities[1].id === 'blocker',
      ),
    ).toBe(true);
    expect(
      conflicts.some(
        (c) => c.kind === 'door-blocked' && c.entities[1].id === 'north',
      ),
    ).toBe(false);
  });
  it('does not mutate the plan and rejects invalid option values', () => {
    const document = plan([item('a', 3, 3)]);
    const before = JSON.stringify(document);
    detectConflicts(room, document, options);
    expect(JSON.stringify(document)).toBe(before);
    for (const clearanceM of [-1, Infinity, NaN, 3])
      expect(() =>
        detectConflicts(room, document, { ...options, clearanceM }),
      ).toThrow();
  });
});
