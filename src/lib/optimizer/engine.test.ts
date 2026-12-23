import { describe, it, expect } from 'vitest';
import { emptyPlan, editPlan, commit, undo } from '../floor-plan';
import { createFurniture, furnitureCatalog } from '../furniture';
import {
  optimizeLayout,
  defaultOptimizerOptions,
  validateAlternative,
} from './engine';
const room = { widthM: 6, lengthM: 4 };
const a = {
  ...createFurniture(furnitureCatalog[0]!, { x: 3, y: 2 }, room),
  id: 'a',
};
const b = { ...a, id: 'b' };
const plan = { ...emptyPlan(), furniture: [a, b] };
const options = {
  ...defaultOptimizerOptions,
  iterations: 12,
  walking: { ...defaultOptimizerOptions.walking, cellSizeM: 0.2 },
};
describe('heuristic layout optimizer', () => {
  it('is deterministic, preserves inputs and ranks improved alternatives', () => {
    const original = JSON.stringify(plan),
      first = optimizeLayout(room, plan, options),
      second = optimizeLayout(room, plan, options);
    expect(first).toEqual(second);
    expect(JSON.stringify(plan)).toBe(original);
    for (let i = 0; i < first.layouts.length; i++) {
      const candidate = first.layouts[i]!;
      expect(candidate.score.total).toBeGreaterThan(first.baseline.score.total);
      expect(candidate.score.hardConflicts).toBeLessThanOrEqual(
        first.baseline.score.hardConflicts,
      );
      validateAlternative(plan, candidate.furniture);
      if (i)
        expect(candidate.score.total).toBeLessThanOrEqual(
          first.layouts[i - 1]!.score.total,
        );
    }
    expect(first.layouts.length).toBeGreaterThan(0);
  });
  it('respects locked pieces and handles an entirely locked room', () => {
    const locked = { ...plan, furniture: [{ ...a, locked: true }, b] };
    const result = optimizeLayout(room, locked, options);
    for (const candidate of result.layouts)
      expect(candidate.furniture.find((i) => i.id === 'a')).toEqual(
        locked.furniture[0],
      );
    expect(
      optimizeLayout(
        room,
        {
          ...plan,
          furniture: plan.furniture.map((i) => ({ ...i, locked: true })),
        },
        options,
      ).layouts,
    ).toEqual([]);
    expect(() =>
      validateAlternative(locked, [{ ...a, locked: true, xM: 2 }, b]),
    ).toThrow(/Locked/);
  });
  it('applies as one reversible room edit', () => {
    const result = optimizeLayout(room, plan, options),
      before = { ...room, layout: plan };
    const candidate = result.layouts[0]!;
    const after = editPlan(before, {
      type: 'apply-layout',
      furniture: candidate.furniture,
    });
    const history = commit({ past: [], present: before, future: [] }, after);
    expect(undo(history).present).toEqual(before);
    expect(after.layout.furniture).toEqual(candidate.furniture);
  });
  it('rejects invalid settings and changed furniture identities or dimensions', () => {
    expect(() =>
      optimizeLayout(room, plan, { ...options, iterations: 10000 }),
    ).toThrow();
    expect(() => validateAlternative(plan, [a])).toThrow();
    expect(() => validateAlternative(plan, [{ ...a, widthM: 1 }, b])).toThrow();
  });
});
