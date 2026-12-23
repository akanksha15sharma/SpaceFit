import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { editPlan, emptyPlan } from '@/lib/floor-plan';
import { createFurniture, furnitureCatalog } from '@/lib/furniture';
import {
  duplicateProject,
  makeProject,
  makeRoom,
} from '@/features/projects/model';
import { listProjects, writeProject } from '@/features/projects/repository';
import { revise } from '@/features/projects/project-store';
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
const fixture = () => {
  const room = makeRoom('Room', 'custom', 6, 5, 'm');
  return { room, project: makeProject('Home', 'm', room) };
};
describe('saved furniture', () => {
  it('round-trips dimensions, position, rotation, colour and name', async () => {
    const { room, project } = fixture();
    await writeProject(project, null);
    const item = {
      ...createFurniture(furnitureCatalog[0]!, { x: 3, y: 2 }, room),
      rotationDeg: 35,
      name: 'Reading sofa',
      color: '#aabbcc',
    };
    const edited = editPlan(room, { type: 'put-furniture', item });
    await writeProject(revise(project, { rooms: [edited] }), 0);
    const reopened = (await listProjects())[0]!;
    expect(reopened.rooms[0]?.layout?.furniture).toEqual([item]);
    const copy = duplicateProject(reopened);
    copy.rooms[0]!.layout!.furniture![0]!.name = 'Independent copy';
    expect(reopened.rooms[0]?.layout?.furniture?.[0]?.name).toBe(
      'Reading sofa',
    );
  });
  it('opens pre-furniture layouts and saves deletions', async () => {
    const { room, project } = fixture();
    const { furniture: _furniture, ...legacy } = emptyPlan();
    void _furniture;
    const initial = { ...project, rooms: [{ ...room, layout: legacy }] };
    await writeProject(initial, null);
    expect(
      (await listProjects())[0]?.rooms[0]?.layout?.furniture,
    ).toBeUndefined();
    const item = createFurniture(furnitureCatalog[0]!, { x: 3, y: 2 }, room);
    const added = editPlan(room, { type: 'put-furniture', item });
    await writeProject(revise(initial, { rooms: [added] }), 0);
    const saved = (await listProjects())[0]!;
    const removed = editPlan(saved.rooms[0]!, {
      type: 'delete-furniture',
      id: item.id,
    });
    await writeProject(revise(saved, { rooms: [removed] }), 1);
    expect((await listProjects())[0]?.rooms[0]?.layout?.furniture).toEqual([]);
  });
  it('rejects stale and invalid writes without replacing the saved furniture', async () => {
    const { room, project } = fixture();
    await writeProject(project, null);
    const item = createFurniture(furnitureCatalog[0]!, { x: 3, y: 2 }, room);
    const updated = revise(project, {
      rooms: [editPlan(room, { type: 'put-furniture', item })],
    });
    await writeProject(updated, 0);
    await expect(
      writeProject(
        revise(project, {
          rooms: [editPlan(room, { type: 'boundary-thickness', value: 0.2 })],
        }),
        0,
      ),
    ).rejects.toThrow(/another tab/);
    const invalid = {
      ...updated,
      rooms: [
        {
          ...room,
          layout: { ...emptyPlan(), furniture: [{ ...item, xM: -5 }] },
        },
      ],
    };
    await expect(writeProject(invalid, 1)).rejects.toThrow(/invalid data/);
    expect((await listProjects())[0]?.rooms[0]?.layout?.furniture).toEqual([
      item,
    ]);
  });
});
