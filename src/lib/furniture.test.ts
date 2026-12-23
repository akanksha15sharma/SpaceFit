import { describe, expect, it } from 'vitest';
import {
  clientToFurniturePoint,
  createFurniture,
  duplicateFurniture,
  furnitureCatalog,
  furnitureCorners,
  furnitureError,
  halfExtents,
  normalizeRotation,
  positionFurniture,
  resizeFurnitureFromCorner,
  type FurnitureItem,
} from './furniture';
import {
  commit,
  editPlan,
  emptyPlan,
  planError,
  redo,
  undo,
} from './floor-plan';
const room = { widthM: 6, lengthM: 5, layout: emptyPlan() };
const sofa = () =>
  createFurniture(furnitureCatalog[0]!, { x: 3, y: 2.5 }, room);
describe('dimensioned furniture catalog', () => {
  it('creates independent instances with catalog dimensions and metadata', () => {
    const first = sofa(),
      second = sofa();
    expect(first.id).not.toBe(second.id);
    expect(first.widthM).toBe(2.2);
    expect(first.depthM).toBe(0.95);
    expect(first.heightM).toBe(0.85);
    expect(first.catalogId).toBe('sofa-three');
    expect(first.rotationDeg).toBe(0);
  });
  it('provides bounded, unique presets across all categories', () => {
    expect(new Set(furnitureCatalog.map((item) => item.id)).size).toBe(
      furnitureCatalog.length,
    );
    expect(new Set(furnitureCatalog.map((item) => item.category)).size).toBe(6);
    for (const entry of furnitureCatalog) {
      const item = createFurniture(entry, { x: 3, y: 2.5 }, room);
      expect(furnitureError(room, item)).toBeNull();
    }
  });
});
describe('furniture coordinates and constraints', () => {
  it('computes a rotated footprint around its centre', () => {
    const item = { ...sofa(), widthM: 2, depthM: 1, rotationDeg: 90 };
    const corners = furnitureCorners(item);
    expect(corners[0]!.x).toBeCloseTo(item.xM + 0.5);
    expect(corners[0]!.y).toBeCloseTo(item.yM - 1);
    expect(halfExtents(item).x).toBeCloseTo(0.5);
    expect(halfExtents(item).y).toBeCloseTo(1);
    const diagonal = { ...item, rotationDeg: 45 };
    expect(halfExtents(diagonal).x).toBeCloseTo(3 / (2 * Math.sqrt(2)));
  });
  it('snaps in metres and clamps all rotated corners at room edges', () => {
    const placed = positionFurniture(
      { ...sofa(), rotationDeg: 35 },
      { x: 99, y: -20 },
      room,
      0.25,
    );
    for (const corner of furnitureCorners(placed)) {
      expect(corner.x).toBeGreaterThanOrEqual(-1e-7);
      expect(corner.y).toBeGreaterThanOrEqual(-1e-7);
      expect(corner.x).toBeLessThanOrEqual(6 + 1e-7);
      expect(corner.y).toBeLessThanOrEqual(5 + 1e-7);
    }
    const snapped = positionFurniture(sofa(), { x: 3.12, y: 2.68 }, room, 0.25);
    expect(snapped.xM).toBe(3);
    expect(snapped.yM).toBe(2.75);
    expect(furnitureError(room, placed)).toBeNull();
  });
  it('rejects items too large to place rather than shrinking catalog dimensions', () => {
    expect(() =>
      createFurniture(
        furnitureCatalog[0]!,
        { x: 0.5, y: 0.5 },
        { widthM: 1, lengthM: 1 },
      ),
    ).toThrow(/too large/);
    expect(() => positionFurniture(sofa(), { x: NaN, y: 2 }, room)).toThrow(
      /coordinate/,
    );
    expect(() => positionFurniture(sofa(), { x: 2, y: 2 }, room, 0)).toThrow(
      /grid/,
    );
  });
  it('converts a browser drop through container offsets, zoom and pan', () => {
    expect(
      clientToFurniturePoint(
        { x: 260, y: 290 },
        { left: 40, top: 60 },
        { x: 20, y: 30, scale: 100 },
      ),
    ).toEqual({ x: 2, y: 2 });
  });
  it('resizes in rotated local axes without moving the centre', () => {
    const original = { ...sofa(), rotationDeg: 90 };
    const resized = resizeFurnitureFromCorner(
      original,
      { x: original.xM - 0.5, y: original.yM + 1.5 },
      0.1,
    );
    expect(resized.widthM).toBeCloseTo(3);
    expect(resized.depthM).toBeCloseTo(1);
    expect(resized.xM).toBe(original.xM);
    expect(resized.yM).toBe(original.yM);
    const crossed = resizeFurnitureFromCorner(original, {
      x: original.xM + 0.5,
      y: original.yM - 1,
    });
    expect(furnitureError(room, crossed)).not.toBeNull();
  });
  it('normalizes negative and multiple-turn rotations', () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(810)).toBe(90);
  });
  it('duplicates with a new identity while keeping copies within bounds', () => {
    const original = positionFurniture(sofa(), { x: 6, y: 5 }, room);
    const copy = duplicateFurniture(original, room, 0.1);
    expect(copy.id).not.toBe(original.id);
    expect(copy.name).toBe('Three-seat sofa (copy)');
    expect(copy.widthM).toBe(original.widthM);
    expect(furnitureError(room, copy)).toBeNull();
    expect(original.name).toBe('Three-seat sofa');
  });
  it('validates untrusted shape, names, colours and non-finite geometry', () => {
    const valid = sofa();
    for (const patch of [
      { name: ' ' },
      { color: 'red' },
      { widthM: -1 },
      { depthM: Infinity },
      { rotationDeg: NaN },
      { heightM: 0 },
      { kind: 'unknown' },
      { xM: -2 },
    ])
      expect(furnitureError(room, { ...valid, ...patch })).not.toBeNull();
  });
});
describe('furniture editing commands and history', () => {
  it('adds, replaces and deletes without mutating previous documents', () => {
    const item = sofa();
    const added = editPlan(room, { type: 'put-furniture', item });
    const updated = editPlan(added, {
      type: 'put-furniture',
      item: { ...item, name: 'My sofa', rotationDeg: -90 },
    });
    expect(room.layout.furniture).toEqual([]);
    expect(added.layout.furniture?.[0]?.name).toBe('Three-seat sofa');
    expect(updated.layout.furniture).toHaveLength(1);
    expect(updated.layout.furniture?.[0]?.rotationDeg).toBe(270);
    expect(
      editPlan(updated, { type: 'delete-furniture', id: item.id }).layout
        .furniture,
    ).toEqual([]);
  });
  it('rejects invalid moves, resizing, rotations and room shrinking atomically', () => {
    const item = { ...sofa(), widthM: 3, depthM: 1, xM: 1.5, yM: 1 };
    const added = editPlan(room, { type: 'put-furniture', item });
    expect(() =>
      editPlan(added, { type: 'put-furniture', item: { ...item, xM: 0 } }),
    ).toThrow(/footprint/);
    expect(() =>
      editPlan(added, { type: 'put-furniture', item: { ...item, widthM: 8 } }),
    ).toThrow(/footprint/);
    expect(() =>
      editPlan(added, {
        type: 'put-furniture',
        item: { ...item, rotationDeg: 90 },
      }),
    ).toThrow(/footprint/);
    expect(() =>
      editPlan(added, { type: 'resize', widthM: 2, lengthM: 5 }),
    ).toThrow(/footprint/);
    expect(added.layout.furniture?.[0]).toEqual(item);
  });
  it('integrates furniture with the same undo/redo timeline as wall edits', () => {
    const item = sofa();
    let history = {
      past: [] as (typeof room)[],
      present: room,
      future: [] as (typeof room)[],
    };
    history = commit(
      history,
      editPlan(history.present, { type: 'put-furniture', item }),
    );
    history = commit(
      history,
      editPlan(history.present, { type: 'boundary-thickness', value: 0.2 }),
    );
    history = commit(
      history,
      editPlan(history.present, {
        type: 'put-furniture',
        item: { ...item, rotationDeg: 90 },
      }),
    );
    expect(undo(history).present.layout.furniture?.[0]?.rotationDeg).toBe(0);
    expect(undo(history).present.layout.boundaryThicknessM).toBe(0.2);
    expect(redo(undo(history)).present.layout.furniture?.[0]?.rotationDeg).toBe(
      90,
    );
    history = commit(
      history,
      editPlan(history.present, { type: 'delete-furniture', id: item.id }),
    );
    expect(undo(history).present.layout.furniture).toHaveLength(1);
  });
  it('accepts legacy layouts and rejects duplicate IDs or oversized collections', () => {
    const { furniture: _furniture, ...legacy } = emptyPlan();
    void _furniture;
    expect(planError(room, legacy)).toBeNull();
    expect(planError(room, { ...legacy, furniture: null })).not.toBeNull();
    const item = sofa();
    expect(
      planError(room, { ...emptyPlan(), furniture: [item, item] }),
    ).toMatch(/Duplicate/);
    const items: FurnitureItem[] = Array.from({ length: 201 }, (_, index) => ({
      ...item,
      id: String(index),
    }));
    expect(planError(room, { ...emptyPlan(), furniture: items })).toMatch(
      /200 furniture/,
    );
  });
  it('permits overlapping footprints for intentional layering', () => {
    const item = sofa();
    const added = editPlan(room, { type: 'put-furniture', item });
    const layered = editPlan(added, {
      type: 'put-furniture',
      item: { ...item, id: 'second' },
    });
    expect(layered.layout.furniture).toHaveLength(2);
  });
});
