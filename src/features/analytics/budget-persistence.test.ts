import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, expect, it } from 'vitest';
import {
  makeProject,
  makeRoom,
  duplicateProject,
} from '@/features/projects/model';
import { listProjects, writeProject } from '@/features/projects/repository';
import { editPlan } from '@/lib/floor-plan';
import { createFurniture, furnitureCatalog } from '@/lib/furniture';
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
it('round-trips room budget and item prices and independently duplicates budgets', async () => {
  const room = makeRoom('Room', 'custom', 6, 5, 'm');
  const item = {
    ...createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, room),
    priceCents: 12345,
  };
  const edited = editPlan(editPlan(room, { type: 'put-furniture', item }), {
    type: 'set-budget',
    budget: { currency: 'INR', limitCents: 100000 },
  });
  const project = makeProject('Home', 'm', edited);
  await writeProject(project, null);
  const reopened = (await listProjects())[0]!;
  expect(reopened.rooms[0]).toEqual(edited);
  const copy = duplicateProject(reopened);
  copy.rooms[0]!.layout!.budget!.limitCents = 0;
  expect(reopened.rooms[0]!.layout!.budget!.limitCents).toBe(100000);
  await expect(
    writeProject(
      {
        ...reopened,
        rooms: [
          {
            ...edited,
            layout: {
              ...edited.layout!,
              budget: { currency: 'USD', limitCents: -1 },
            },
          },
        ],
      },
      0,
    ),
  ).rejects.toThrow(/invalid/);
  expect((await listProjects())[0]).toEqual(reopened);
});
it('loads pre-budget records without a schema upgrade', async () => {
  const project = makeProject(
    'Legacy',
    'm',
    makeRoom('Room', 'custom', 4, 4, 'm'),
  );
  await writeProject(project, null);
  expect((await listProjects())[0]!.rooms[0]!.layout).toBeUndefined();
});
