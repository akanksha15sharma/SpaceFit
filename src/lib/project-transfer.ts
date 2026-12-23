import { isProject, type Project } from '@/features/projects/model';
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export interface ProjectBackup {
  format: 'spacefit-project';
  version: 1;
  exportedAt: string;
  project: Project;
}
function assertTransferProject(value: unknown): asserts value is Project {
  if (!isProject(value))
    throw new Error(
      'Invalid project: check names, units, dimensions, unique room IDs, layout geometry, prices and budget settings.',
    );
  if (value.rooms.length > 100)
    throw new Error('A project import supports up to 100 rooms.');
}
export function serializeProject(project: Project): string {
  assertTransferProject(project);
  const backup: ProjectBackup = {
    format: 'spacefit-project',
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  const json = JSON.stringify(backup, null, 2);
  if (new TextEncoder().encode(json).length > MAX_IMPORT_BYTES)
    throw new Error('This project exceeds the 5 MB backup limit.');
  return json;
}
export function parseProjectBackup(text: string): Project {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES)
    throw new Error('Choose a JSON file smaller than 5 MB.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (
    typeof value !== 'object' ||
    value === null ||
    !('format' in value) ||
    value.format !== 'spacefit-project' ||
    !('version' in value) ||
    value.version !== 1 ||
    !('project' in value)
  )
    throw new Error('Choose a supported SpaceFit project backup (version 1).');
  // Reject dangerous property names throughout the document, even in unused extension fields.
  const visit = (node: unknown) => {
    if (typeof node !== 'object' || node === null) return;
    for (const [key, child] of Object.entries(node)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key))
        throw new Error('The backup contains an unsupported property name.');
      visit(child);
    }
  };
  try {
    visit(value);
  } catch (error) {
    if (error instanceof RangeError)
      throw new Error('The backup is nested too deeply.');
    throw error;
  }
  assertTransferProject(value.project);
  return structuredClone(value.project);
}
/** Imported records always get new project/room identities; layout-local IDs remain consistent. */
export function prepareImportedProject(project: Project): Project {
  assertTransferProject(project);
  const now = new Date().toISOString();
  return {
    ...structuredClone(project),
    id: crypto.randomUUID(),
    revision: 0,
    name: `${project.name.slice(0, 69)} (imported)`,
    createdAt: now,
    updatedAt: now,
    rooms: project.rooms.map((room) => ({
      ...structuredClone(room),
      id: crypto.randomUUID(),
    })),
  };
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function safeFilename(name: string) {
  return (
    name
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70) || 'spacefit'
  );
}
