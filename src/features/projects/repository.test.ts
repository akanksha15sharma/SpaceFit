import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeProject, makeRoom } from './model';
import { deleteProject, listProjects, writeProject } from './repository';
import { revise } from './project-store';
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
const create = () =>
  makeProject('Home', 'm', makeRoom('Room', 'custom', 4, 5, 'm'));
describe('IndexedDB repository', () => {
  it('creates, reads, updates, and deletes durable records across connections', async () => {
    const project = create();
    await writeProject(project, null);
    expect(await listProjects()).toEqual([project]);
    const renamed = revise(project, { name: 'Renamed' });
    await writeProject(renamed, project.revision);
    expect((await listProjects())[0]?.name).toBe('Renamed');
    await deleteProject(project.id, renamed.revision);
    expect(await listProjects()).toEqual([]);
  });
  it('rejects stale writes and deletes without losing the latest record', async () => {
    const project = create();
    await writeProject(project, null);
    const updated = revise(project, { name: 'Latest' });
    await writeProject(updated, 0);
    await expect(
      writeProject(revise(project, { name: 'Stale' }), 0),
    ).rejects.toThrow(/another tab/);
    await expect(deleteProject(project.id, 0)).rejects.toThrow(/another tab/);
    expect(await listProjects()).toEqual([updated]);
  });
  it('rejects duplicate IDs and invalid records before overwriting storage', async () => {
    const project = create();
    await writeProject(project, null);
    await expect(writeProject(project, null)).rejects.toThrow();
    await expect(writeProject({ ...project, name: '' }, 0)).rejects.toThrow(
      /invalid data/,
    );
    expect(await listProjects()).toEqual([project]);
  });
});

it('rejects a serialization failure and preserves the previous saved record', async () => {
  const project = create();
  await writeProject(project, null);
  const invalid = Object.assign(revise(project, { name: 'Not saved' }), {
    extension: () => undefined,
  });
  await expect(writeProject(invalid, 0)).rejects.toThrow(
    'Could not save changes',
  );
  expect(await listProjects()).toEqual([project]);
});
