import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { makeProject, makeRoom } from '@/features/projects/model';
import { listProjects, writeProject } from '@/features/projects/repository';
import { emptyPlan } from './floor-plan';
import { createFurniture, furnitureCatalog } from './furniture';
import {
  MAX_IMPORT_BYTES,
  parseProjectBackup,
  prepareImportedProject,
  safeFilename,
  serializeProject,
} from './project-transfer';
const room = makeRoom('読書 room', 'custom', 6, 5, 'm');
room.layout = {
  ...emptyPlan(),
  budget: { currency: 'INR', limitCents: 200000 },
  furniture: [
    {
      ...createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, room),
      priceCents: 12345,
      locked: true,
    },
  ],
};
const project = makeProject('My home', 'ft', room);
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
describe('project backups', () => {
  it('losslessly round trips complete project data and imports an independent new project', async () => {
    const parsed = parseProjectBackup(serializeProject(project));
    expect(parsed).toEqual(project);
    const imported = prepareImportedProject(parsed);
    expect(imported.id).not.toBe(project.id);
    expect(imported.rooms[0]!.id).not.toBe(room.id);
    expect(imported.revision).toBe(0);
    expect(imported.rooms[0]!.layout).toEqual(room.layout);
    await writeProject(project, null);
    await writeProject(imported, null);
    expect(await listProjects()).toHaveLength(2);
    imported.rooms[0]!.layout!.furniture![0]!.priceCents = 0;
    expect(project.rooms[0]!.layout!.furniture![0]!.priceCents).toBe(12345);
  });
  it('rejects malformed, oversized, unsupported and unsafe files', () => {
    expect(() => parseProjectBackup('{')).toThrow(/valid JSON/);
    expect(() => parseProjectBackup('x'.repeat(MAX_IMPORT_BYTES + 1))).toThrow(
      /5 MB/,
    );
    expect(() => parseProjectBackup(JSON.stringify(project))).toThrow(
      /supported/,
    );
    const backup = JSON.parse(serializeProject(project));
    backup.version = 2;
    expect(() => parseProjectBackup(JSON.stringify(backup))).toThrow(
      /version 1/,
    );
    expect(() =>
      parseProjectBackup(
        serializeProject(project).replace(
          '"format":',
          '"__proto__": {}, "format":',
        ),
      ),
    ).toThrow(/property name/);
  });
  it('rejects invalid geometry, money, room identities and excessive room counts', () => {
    const serialize = (rooms: unknown[]) =>
      JSON.stringify({
        format: 'spacefit-project',
        version: 1,
        project: { ...project, rooms },
      });
    expect(() =>
      parseProjectBackup(serialize([{ ...room, widthM: -2 }])),
    ).toThrow(/Invalid project/);
    expect(() =>
      parseProjectBackup(
        serialize([
          {
            ...room,
            layout: {
              ...room.layout,
              budget: { currency: 'USD', limitCents: -1 },
            },
          },
        ]),
      ),
    ).toThrow(/Invalid project/);
    expect(() => parseProjectBackup(serialize([room, room]))).toThrow(/unique/);
    expect(() =>
      parseProjectBackup(
        serialize(
          Array.from({ length: 101 }, (_, i) => ({ ...room, id: String(i) })),
        ),
      ),
    ).toThrow(/100 rooms/);
  });
  it('normalizes filenames and retains a safe fallback', () => {
    expect(safeFilename('../My home / 😃')).toBe('My-home');
    expect(safeFilename('日本語')).toBe('spacefit');
  });
});
