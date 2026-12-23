import { describe, expect, it } from 'vitest';
import {
  connectedComponents,
  neighbors,
  pointCell,
  squaredDistanceTransform,
} from './grid';
import { astar, compressRoute } from './astar';
describe('squared Euclidean distance transform', () => {
  it('matches brute-force distances on several non-square sampled grids', () => {
    for (const [cols, rows] of [
      [3, 5],
      [7, 4],
      [1, 8],
      [6, 1],
    ]) {
      const blocked = Uint8Array.from({ length: cols! * rows! }, (_, i) =>
          i % 5 === 0 ? 1 : 0,
        ),
        result = squaredDistanceTransform(blocked, cols!, rows!);
      for (let i = 0; i < blocked.length; i++) {
        let expected = Infinity;
        for (let j = 0; j < blocked.length; j++)
          if (blocked[j])
            expected = Math.min(
              expected,
              ((i % cols!) - (j % cols!)) ** 2 +
                (Math.floor(i / cols!) - Math.floor(j / cols!)) ** 2,
            );
        expect(result[i]).toBe(expected);
      }
    }
  });
  it('handles no sites, all sites, and invalid dimensions', () => {
    expect([...squaredDistanceTransform(new Uint8Array(4), 2, 2)]).toEqual([
      Infinity,
      Infinity,
      Infinity,
      Infinity,
    ]);
    expect([
      ...squaredDistanceTransform(new Uint8Array(4).fill(1), 2, 2),
    ]).toEqual([0, 0, 0, 0]);
    expect(() => squaredDistanceTransform(new Uint8Array(4), 3, 2)).toThrow();
  });
});
describe('grid graph and A*', () => {
  const grid = { cols: 5, rows: 5, cellSizeM: 0.1 };
  it('finds the octile optimum in open space and handles identical endpoints', () => {
    const allowed = new Uint8Array(25).fill(1);
    const route = astar(grid, allowed, 0, 24)!;
    expect(route.distanceM).toBeCloseTo(0.4 * Math.SQRT2);
    expect(route.indices).toEqual([0, 6, 12, 18, 24]);
    expect(astar(grid, allowed, 3, 3)).toEqual({ indices: [3], distanceM: 0 });
    expect(compressRoute(route.indices, 5)).toEqual([0, 24]);
  });
  it('forbids diagonal corner cutting for both routes and components', () => {
    const small = { cols: 2, rows: 2, cellSizeM: 1 },
      allowed = Uint8Array.from([1, 0, 0, 1]);
    expect(neighbors(small, 0, allowed)).toEqual([]);
    expect(astar(small, allowed, 0, 3)).toBeNull();
    expect(connectedComponents(small, allowed).components).toHaveLength(2);
  });
  it('finds a detour and agrees with a Dijkstra reference on a maze', () => {
    const allowed = new Uint8Array(25).fill(1);
    for (const i of [2, 7, 12, 17, 16]) allowed[i] = 0;
    const route = astar(grid, allowed, 0, 4)!;
    const scores = new Float64Array(25);
    scores.fill(Infinity);
    scores[0] = 0;
    const visited = new Set<number>();
    for (let step = 0; step < 25; step++) {
      let at = -1;
      for (let i = 0; i < 25; i++)
        if (!visited.has(i) && (at < 0 || scores[i]! < scores[at]!)) at = i;
      if (at < 0 || !Number.isFinite(scores[at])) break;
      visited.add(at);
      for (const next of neighbors(grid, at, allowed))
        scores[next.index] = Math.min(
          scores[next.index]!,
          scores[at]! + next.cost,
        );
    }
    expect(route.distanceM).toBeCloseTo(scores[4]!);
    expect(route.distanceM).toBeGreaterThan(0.4);
    for (let i = 1; i < route.indices.length; i++)
      expect(
        neighbors(grid, route.indices[i - 1]!, allowed).some(
          (next) => next.index === route.indices[i],
        ),
      ).toBe(true);
  });
  it('returns no route for blocked, disconnected or out-of-range endpoints', () => {
    const allowed = new Uint8Array(25).fill(1);
    for (let y = 0; y < 5; y++) allowed[y * 5 + 2] = 0;
    expect(astar(grid, allowed, 0, 4)).toBeNull();
    expect(astar(grid, allowed, 2, 4)).toBeNull();
    expect(astar(grid, allowed, -1, 4)).toBeNull();
    expect(astar(grid, allowed, 0, 25)).toBeNull();
    expect(pointCell(grid, { x: -0.1, y: 0 })).toBeNull();
    expect(pointCell(grid, { x: 0.15, y: 0.25 })).toBe(11);
  });
  it('compresses only collinear steps and preserves bends', () => {
    expect(compressRoute([0, 1, 2, 7, 12], 5)).toEqual([0, 2, 12]);
  });
});
