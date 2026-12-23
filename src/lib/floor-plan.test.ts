import { describe, expect, it } from 'vitest';
import {
  commit,
  distance,
  editPlan,
  emptyPlan,
  fitView,
  getWalls,
  planError,
  pointAt,
  projectOffset,
  redo,
  screenToWorld,
  snap,
  snapPoint,
  undo,
  wallSegments,
  worldToScreen,
  zoomAt,
  type History,
  type Opening,
  type Wall,
} from './floor-plan';
const room = { widthM: 6, lengthM: 4, layout: emptyPlan() };
const partition: Wall = {
  id: 'partition',
  start: { x: 1, y: 1 },
  end: { x: 5, y: 1 },
  thicknessM: 0.12,
};
const door: Opening = {
  id: 'door',
  wallId: 'north',
  kind: 'door',
  offsetM: 1,
  widthM: 0.9,
  hinge: 'start',
};
describe('coordinate system', () => {
  it('maps world metres to pixels and back at any pan/scale', () => {
    const view = { x: -140, y: 85, scale: 73 };
    const p = { x: 3.25, y: 1.75 };
    const result = screenToWorld(worldToScreen(p, view), view);
    expect(result.x).toBeCloseTo(p.x);
    expect(result.y).toBeCloseTo(p.y);
  });
  it('anchors pointer position during zoom and bounds scale', () => {
    const view = { x: 70, y: 40, scale: 50 };
    const pointer = { x: 200, y: 180 };
    const anchor = screenToWorld(pointer, view);
    const next = zoomAt(view, pointer, 100);
    expect(screenToWorld(pointer, next)).toEqual(anchor);
    expect(zoomAt(view, pointer, 1e9).scale).toBe(1200);
    expect(zoomAt(view, pointer, 0.01).scale).toBe(0.1);
  });
  it('fits real dimensions with equal horizontal and vertical scale', () => {
    const view = fitView(room, 800, 500);
    expect(view.scale).toBe(100);
    expect(worldToScreen({ x: 6, y: 4 }, view)).toEqual({ x: 700, y: 450 });
  });
  it('snaps fractional and negative metre coordinates', () => {
    expect(snap(0.26, 0.1)).toBeCloseTo(0.3);
    expect(snap(-0.26, 0.1)).toBeCloseTo(-0.3);
    expect(snapPoint({ x: 1.24, y: 2.76 }, 0.25)).toEqual({ x: 1.25, y: 2.75 });
    expect(() => snap(1, 0)).toThrow();
  });
  it('projects points onto diagonal and reversed wall directions', () => {
    const diagonal = {
      ...partition,
      start: { x: 0, y: 0 },
      end: { x: 3, y: 4 },
    };
    expect(distance(diagonal.start, diagonal.end)).toBe(5);
    expect(pointAt(diagonal, 2.5)).toEqual({ x: 1.5, y: 2 });
    expect(projectOffset(diagonal, { x: 1.5, y: 2 })).toBeCloseTo(2.5);
    const south = getWalls(room, room.layout)[2]!;
    expect(pointAt(south, 1)).toEqual({ x: 5, y: 4 });
    expect(projectOffset(south, { x: 4, y: 4 })).toBe(2);
  });
});
describe('editing commands', () => {
  it('immutably adds and edits walls and openings', () => {
    const added = editPlan(room, { type: 'put-wall', wall: partition });
    expect(room.layout.partitions).toEqual([]);
    const moved = editPlan(added, {
      type: 'put-wall',
      wall: { ...partition, end: { x: 4, y: 2 } },
    });
    expect(moved.layout.partitions).toHaveLength(1);
    expect(added.layout.partitions[0]?.end).toEqual({ x: 5, y: 1 });
    const withDoor = editPlan(moved, { type: 'put-opening', opening: door });
    const changed = editPlan(withDoor, {
      type: 'put-opening',
      opening: { ...door, widthM: 1.2, hinge: 'end' },
    });
    expect(changed.layout.openings[0]?.widthM).toBe(1.2);
    expect(
      editPlan(changed, { type: 'delete-opening', id: door.id }).layout
        .openings,
    ).toEqual([]);
  });
  it('cascades opening deletion when removing a partition', () => {
    const added = editPlan(room, { type: 'put-wall', wall: partition });
    const attached = editPlan(added, {
      type: 'put-opening',
      opening: { ...door, wallId: partition.id },
    });
    expect(
      editPlan(attached, { type: 'delete-wall', id: partition.id }).layout,
    ).toEqual(emptyPlan());
    expect(() => editPlan(room, { type: 'delete-wall', id: 'north' })).toThrow(
      /cannot be removed/,
    );
  });
  it('rejects overlaps and out-of-range openings, while allowing touching edges', () => {
    const added = editPlan(room, { type: 'put-opening', opening: door });
    expect(() =>
      editPlan(added, {
        type: 'put-opening',
        opening: { ...door, id: 'window', kind: 'window', offsetM: 1.5 },
      }),
    ).toThrow(/overlap/);
    expect(() =>
      editPlan(room, {
        type: 'put-opening',
        opening: { ...door, offsetM: 5.5 },
      }),
    ).toThrow(/entirely/);
    expect(() =>
      editPlan(added, {
        type: 'put-opening',
        opening: { ...door, id: 'next', offsetM: 1.9 },
      }),
    ).not.toThrow();
  });
  it('rejects unsafe room resize without losing the original layout', () => {
    const added = editPlan(room, { type: 'put-wall', wall: partition });
    expect(() =>
      editPlan(added, { type: 'resize', widthM: 3, lengthM: 4 }),
    ).toThrow(/inside/);
    expect(added.widthM).toBe(6);
    expect(
      editPlan(added, { type: 'resize', widthM: 7, lengthM: 5 }).layout
        .partitions[0],
    ).toEqual(partition);
    const withDoor = editPlan(room, {
      type: 'put-opening',
      opening: { ...door, offsetM: 4.5 },
    });
    expect(() =>
      editPlan(withDoor, { type: 'resize', widthM: 5, lengthM: 4 }),
    ).toThrow(/entirely/);
  });
  it('rejects invalid endpoint, length, thickness and non-finite input', () => {
    for (const wall of [
      { ...partition, end: partition.start },
      { ...partition, start: { x: -1, y: 1 } },
      { ...partition, thicknessM: 0 },
      { ...partition, end: { x: NaN, y: 1 } },
    ])
      expect(() => editPlan(room, { type: 'put-wall', wall })).toThrow();
    expect(() =>
      editPlan(room, { type: 'boundary-thickness', value: 0.8 }),
    ).toThrow();
    expect(() =>
      editPlan(room, { type: 'resize', widthM: Infinity, lengthM: 4 }),
    ).toThrow();
  });
  it('renders real gaps along walls instead of painting openings on top', () => {
    const wall = getWalls(room, room.layout)[0]!;
    const segments = wallSegments(wall, [door]);
    expect(segments).toHaveLength(2);
    expect(segments[0]).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ]);
    expect(segments[1]![0].x).toBeCloseTo(1.9, 10);
    expect(segments[1]![0].y).toBe(0);
    expect(segments[1]![1]).toEqual({ x: 6, y: 0 });
  });
  it('validates untrusted persisted layouts', () => {
    expect(planError(room, { ...emptyPlan(), version: 2 })).toMatch(/format/);
    expect(
      planError(room, {
        ...emptyPlan(),
        openings: [{ ...door, wallId: 'missing' }],
      }),
    ).toMatch(/entirely/);
    expect(
      planError(room, { ...emptyPlan(), partitions: [partition, partition] }),
    ).toMatch(/duplicate/);
    expect(
      planError(room, {
        ...emptyPlan(),
        openings: [door, { ...door, wallId: 'south' }],
      }),
    ).toMatch(/duplicate/);
  });
  it('supports bounded undo/redo and clears redo on a new branch', () => {
    const initial: History<typeof room> = {
      past: [],
      present: room,
      future: [],
    };
    const next = editPlan(room, { type: 'boundary-thickness', value: 0.2 });
    const history = commit(initial, next);
    expect(undo(history).present).toEqual(room);
    expect(redo(undo(history)).present).toEqual(next);
    expect(
      commit(
        undo(history),
        editPlan(room, { type: 'resize', widthM: 5, lengthM: 4 }),
      ).future,
    ).toEqual([]);
    let large = initial;
    for (let i = 0; i < 70; i++) large = commit(large, room);
    expect(large.past).toHaveLength(50);
  });
});
