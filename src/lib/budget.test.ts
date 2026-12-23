import { describe, expect, it } from 'vitest';
import {
  budgetSummary,
  defaultBudget,
  parseMoney,
  validBudget,
} from './budget';
import {
  createFurniture,
  furnitureCatalog,
  duplicateFurniture,
} from './furniture';
import { commit, editPlan, emptyPlan, redo, undo } from './floor-plan';
const room = { widthM: 6, lengthM: 5, layout: emptyPlan() };
const sofa = createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, room);
describe('budget calculations and editing', () => {
  it('parses exact minor units and rejects invalid amounts', () => {
    expect(parseMoney('0.29')).toBe(29);
    expect(parseMoney(' 12.50 ')).toBe(1250);
    for (const text of ['-1', '1.001', '', 'Infinity', '1e3', '1000000001'])
      expect(parseMoney(text)).toBeNull();
    expect(validBudget({ currency: 'JPY', limitCents: 20 })).toBe(false);
    expect(validBudget({ currency: 'USD', limitCents: NaN })).toBe(false);
  });
  it('groups catalog categories, distinguishes unpriced and free, and flags overspend', () => {
    const other = { ...sofa, id: 'other', catalogId: 'custom', priceCents: 0 };
    const result = budgetSummary(
      [{ ...sofa, priceCents: 12999 }, other, { ...sofa, id: 'unpriced' }],
      { currency: 'USD', limitCents: 10000 },
    );
    expect(result).toEqual({
      totalCents: 12999,
      unpriced: 1,
      remainingCents: -2999,
      categories: [
        { name: 'Living', cents: 12999 },
        { name: 'Other', cents: 0 },
      ],
    });
    expect(budgetSummary([], defaultBudget)).toEqual({
      totalCents: 0,
      unpriced: 0,
      remainingCents: null,
      categories: [],
    });
  });
  it('preserves per-piece prices on duplicate and recalculates on deletion', () => {
    const priced = { ...sofa, priceCents: 1050 };
    const copy = duplicateFurniture(priced, room);
    const added = editPlan(
      editPlan(room, { type: 'put-furniture', item: priced }),
      { type: 'put-furniture', item: copy },
    );
    expect(
      budgetSummary(added.layout.furniture!, defaultBudget).totalCents,
    ).toBe(2100);
    const deleted = editPlan(added, { type: 'delete-furniture', id: copy.id });
    expect(
      budgetSummary(deleted.layout.furniture!, defaultBudget).totalCents,
    ).toBe(1050);
  });
  it('includes budget and price edits in undo/redo and validates storage data', () => {
    const next = editPlan(room, {
      type: 'set-budget',
      budget: { currency: 'INR', limitCents: 300000 },
    });
    const history = commit({ past: [], present: room, future: [] }, next);
    expect(undo(history).present).toEqual(room);
    expect(redo(undo(history)).present).toEqual(next);
    expect(() =>
      editPlan(room, {
        type: 'put-furniture',
        item: { ...sofa, priceCents: -1 },
      }),
    ).toThrow();
    expect(() =>
      editPlan(room, {
        type: 'set-budget',
        budget: { currency: 'USD', limitCents: 0.5 },
      }),
    ).toThrow();
  });
});
