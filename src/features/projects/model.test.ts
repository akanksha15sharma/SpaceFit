import { describe, expect, it } from 'vitest';
import {
  duplicateProject,
  fromMeters,
  isProject,
  makeProject,
  makeRoom,
  toMeters,
} from './model';
describe('project model', () => {
  it('uses canonical metric dimensions and converts imperial input', () => {
    const room = makeRoom('Study', 'office', 10, 12, 'ft');
    expect(room.widthM).toBeCloseTo(3.048);
    expect(fromMeters(room.lengthM, 'ft')).toBeCloseTo(12);
    expect(toMeters(fromMeters(5.4, 'ft'), 'ft')).toBeCloseTo(5.4);
  });
  it('rejects invalid dimensions and blank names', () => {
    for (const dimension of [0, -1, NaN, Infinity, 101])
      expect(() => makeRoom('Room', 'custom', dimension, 4, 'm')).toThrow();
    expect(() =>
      makeProject('   ', 'm', makeRoom('Room', 'custom', 4, 4, 'm')),
    ).toThrow();
  });
  it('duplicates projects with independent room identities', () => {
    const original = makeProject(
      'Home',
      'm',
      makeRoom('Study', 'office', 3, 4, 'm'),
    );
    const copy = duplicateProject(original);
    expect(copy.id).not.toBe(original.id);
    expect(copy.rooms[0]?.id).not.toBe(original.rooms[0]?.id);
    expect(copy.rooms[0]?.widthM).toBe(3);
    expect(copy.name).toBe('Home (copy)');
    expect(isProject(copy)).toBe(true);
  });
  it('validates unknown stored data without coercion', () => {
    const project = makeProject(
      'Home',
      'm',
      makeRoom('Room', 'custom', 4, 4, 'm'),
    );
    expect(isProject({ ...project, schemaVersion: 2 })).toBe(false);
    expect(
      isProject({ ...project, rooms: [{ ...project.rooms[0], widthM: '4' }] }),
    ).toBe(false);
    expect(
      isProject({
        ...project,
        rooms: [{ ...project.rooms[0], kind: '__proto__' }],
      }),
    ).toBe(false);
  });
});

it('rejects duplicate room identities, padded oversized names and unsafe revisions', () => {
  const room = makeRoom('Room', 'custom', 4, 4, 'm');
  const project = makeProject('Home', 'm', room);
  expect(isProject({ ...project, rooms: [room, room] })).toBe(false);
  expect(isProject({ ...project, name: ' '.repeat(1000) + 'Home' })).toBe(
    false,
  );
  expect(isProject({ ...project, revision: Number.MAX_SAFE_INTEGER + 1 })).toBe(
    false,
  );
});
