import { isProject, type Project } from './model';
const databaseName = 'spacefit-workspace';
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(
        new Error(
          'IndexedDB is unavailable. Enable browser storage to save projects.',
        ),
      );
      return;
    }
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore('projects', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else {
        request.result.onversionchange = () => request.result.close();
        resolve(request.result);
      }
    };
    request.onerror = () =>
      reject(
        new Error(
          'Could not open local storage. Check browser permissions and retry.',
        ),
      );
    request.onblocked = () => {
      blocked = true;
      reject(
        new Error('Close other SpaceFit tabs, then retry the storage upgrade.'),
      );
    };
  });
}
export async function listProjects(): Promise<Project[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readonly');
    const request = tx.objectStore('projects').getAll();
    tx.oncomplete = () => {
      db.close();
      const values: unknown[] = request.result;
      if (!values.every(isProject)) {
        reject(
          new Error(
            'Saved data has an unsupported format. Existing records have been preserved.',
          ),
        );
        return;
      }
      resolve(values.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    };
    tx.onabort = () => {
      db.close();
      reject(new Error('Could not read saved projects. Please retry.'));
    };
  });
}
/** Compare revision and write in the same transaction to prevent silent stale-tab overwrites. */
export async function writeProject(
  project: Project,
  expectedRevision: number | null,
): Promise<void> {
  if (!isProject(project))
    throw new Error('This project contains invalid data and was not saved.');
  await mutate(project.id, expectedRevision, project);
}
export async function deleteProject(
  id: string,
  expectedRevision: number,
): Promise<void> {
  await mutate(id, expectedRevision);
}
async function mutate(
  id: string,
  expectedRevision: number | null,
  project?: Project,
): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    const store = tx.objectStore('projects');
    const request = store.get(id);
    let conflict = false;
    let serializationFailure = false;
    request.onsuccess = () => {
      const existing: unknown = request.result;
      if (
        (expectedRevision === null && existing !== undefined) ||
        (expectedRevision !== null &&
          (!isProject(existing) || existing.revision !== expectedRevision))
      ) {
        conflict = true;
        tx.abort();
        return;
      }
      try {
        if (project) store.put(project);
        else store.delete(id);
      } catch {
        serializationFailure = true;
        // Synchronous clone/serialization errors must reject the save, not leave its promise pending.
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onabort = () => {
      db.close();
      reject(
        new Error(
          conflict
            ? 'This project changed in another tab. Reload saved projects and try again.'
            : serializationFailure
              ? 'Could not save changes because project data could not be serialized. Your previous saved data is unchanged.'
              : 'Could not save changes. Your previous saved data is unchanged. Check available browser storage.',
        ),
      );
    };
  });
}
