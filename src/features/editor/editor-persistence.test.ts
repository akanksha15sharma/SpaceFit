import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { editPlan, emptyPlan } from '@/lib/floor-plan';
import {
  duplicateProject,
  isProject,
  makeProject,
  makeRoom,
} from '@/features/projects/model';
import { listProjects, writeProject } from '@/features/projects/repository';
import { revise } from '@/features/projects/project-store';
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
describe('saved floor plans', () => {
  it('opens legacy rooms without rewriting them and persists a new layout', async () => {
    const room = makeRoom('Studio', 'custom', 6, 4, 'm');
    const project = makeProject('Home', 'm', room);
    await writeProject(project, null);
    expect((await listProjects())[0]?.rooms[0]?.layout).toBeUndefined();
    const edited = editPlan(room, {
      type: 'put-opening',
      opening: {
        id: 'door',
        kind: 'door',
        wallId: 'north',
        offsetM: 1,
        widthM: 0.9,
        hinge: 'start',
      },
    });
    const updated = revise(project, { rooms: [edited] });
    await writeProject(updated, 0);
    const stored = (await listProjects())[0]!;
    expect(stored.rooms[0]?.layout?.openings).toEqual(edited.layout?.openings);
    expect(stored.revision).toBe(1);
    expect(stored.rooms[0]?.widthM).toBe(6);
  });
  it('preserves the latest layout after a stale write', async () => {
    const room = makeRoom('Studio', 'custom', 6, 4, 'm');
    const project = makeProject('Home', 'm', room);
    await writeProject(project, null);
    const edited = editPlan(room, { type: 'boundary-thickness', value: 0.2 });
    const updated = revise(project, { rooms: [edited] });
    await writeProject(updated, 0);
    await expect(
      writeProject(
        revise(project, {
          rooms: [editPlan(room, { type: 'resize', widthM: 5, lengthM: 4 })],
        }),
        0,
      ),
    ).rejects.toThrow(/another tab/);
    expect((await listProjects())[0]?.rooms[0]).toEqual(edited);
  });
  it('validates layout geometry on writes and deep-copies it when duplicating', async () => {
    const room = {
      ...makeRoom('Studio', 'custom', 6, 4, 'm'),
      layout: emptyPlan(),
    };
    const project = makeProject('Home', 'm', room);
    const copy = duplicateProject(project);
    copy.rooms[0]!.layout!.boundaryThicknessM = 0.3;
    expect(project.rooms[0]!.layout!.boundaryThicknessM).toBe(0.15);
    const invalid = {
      ...project,
      rooms: [{ ...room, layout: { ...emptyPlan(), boundaryThicknessM: 9 } }],
    };
    expect(isProject(invalid)).toBe(false);
    await expect(writeProject(invalid, null)).rejects.toThrow(/invalid data/);
    expect(await listProjects()).toEqual([]);
  });
});
