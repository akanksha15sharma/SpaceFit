import { describe, it, expect } from 'vitest';
import {
  planToScene,
  sceneToPlan,
  planYaw,
  wallSlabs,
  buildRoomScene,
  furnitureParts,
} from './scene-model';
import { emptyPlan, getWalls } from './floor-plan';
import { furnitureKinds } from './furniture';
describe('3D conversion', () => {
  const room = { widthM: 6, lengthM: 4 };
  it('centres the floor and round trips coordinates', () => {
    expect(planToScene(room, { x: 3, y: 2 }, 1)).toEqual([0, 1, 0]);
    expect(sceneToPlan(room, planToScene(room, { x: 1, y: 3 }))).toEqual({
      x: 1,
      y: 3,
    });
    expect(planYaw(90)).toBeCloseTo(-Math.PI / 2);
  });
  it('cuts true door and window voids while preserving headers and sills', () => {
    const wall = getWalls(room, emptyPlan())[0]!;
    const door = {
      id: 'd',
      wallId: 'north',
      kind: 'door' as const,
      offsetM: 1,
      widthM: 1,
      hinge: 'start' as const,
    };
    const slabs = wallSlabs(wall, [door], 2.7);
    expect(slabs.some((s) => s.offsetM === 1 && s.bottomM === 0)).toBe(false);
    expect(slabs.some((s) => s.offsetM === 1 && s.bottomM === 2.1)).toBe(true);
    expect(
      wallSlabs(wall, [{ ...door, kind: 'window' }], 2.7).some(
        (s) => s.offsetM === 1 && s.bottomM === 0 && s.heightM === 0.9,
      ),
    ).toBe(true);
  });
  it('keeps all furniture parts inside their normalized dimension envelopes', () => {
    for (const kind of furnitureKinds)
      for (const p of furnitureParts(kind)) {
        expect(Math.abs(p.position[0]) + p.size[0] / 2).toBeLessThanOrEqual(
          0.500001,
        );
        expect(Math.abs(p.position[2]) + p.size[2] / 2).toBeLessThanOrEqual(
          0.500001,
        );
        expect(p.position[1] - p.size[1] / 2).toBeGreaterThanOrEqual(-0.000001);
        expect(p.position[1] + p.size[1] / 2).toBeLessThanOrEqual(1.000001);
      }
  });
  it('uses explicit heights and rejects openings above the room', () => {
    expect(buildRoomScene({ ...room, heightM: 3 }, emptyPlan()).heightM).toBe(
      3,
    );
    expect(() =>
      buildRoomScene(room, {
        ...emptyPlan(),
        openings: [
          {
            id: 'd',
            wallId: 'north',
            kind: 'door',
            offsetM: 1,
            widthM: 1,
            hinge: 'start',
            heightM: 4,
          },
        ],
      }),
    ).toThrow();
  });
});
