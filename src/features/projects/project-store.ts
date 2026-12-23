import { create } from 'zustand';
import type { Project } from './model';
import { deleteProject, listProjects, writeProject } from './repository';
interface ProjectState {
  projects: Project[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  busy: boolean;
  error: string | null;
  load: () => Promise<void>;
  save: (project: Project, expectedRevision: number | null) => Promise<boolean>;
  remove: (project: Project) => Promise<boolean>;
}
function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong with local storage.';
}
export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  status: 'idle',
  busy: false,
  error: null,
  load: async () => {
    if (get().status === 'loading' || get().busy) return;
    set({ status: 'loading', error: null });
    try {
      set({ projects: await listProjects(), status: 'ready' });
    } catch (error) {
      set({ status: 'error', error: message(error) });
    }
  },
  save: async (project, expectedRevision) => {
    if (get().busy || get().status !== 'ready') return false;
    set({ busy: true, error: null });
    try {
      await writeProject(project, expectedRevision);
      set((state) => ({
        projects: [
          project,
          ...state.projects.filter((item) => item.id !== project.id),
        ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        busy: false,
      }));
      return true;
    } catch (error) {
      set({ busy: false, error: message(error) });
      return false;
    }
  },
  remove: async (project) => {
    if (get().busy || get().status !== 'ready') return false;
    set({ busy: true, error: null });
    try {
      await deleteProject(project.id, project.revision);
      set((state) => ({
        projects: state.projects.filter((item) => item.id !== project.id),
        busy: false,
      }));
      return true;
    } catch (error) {
      set({ busy: false, error: message(error) });
      return false;
    }
  },
}));
export function revise(
  project: Project,
  changes: Partial<Pick<Project, 'name' | 'rooms' | 'unit'>>,
): Project {
  return {
    ...project,
    ...changes,
    revision: project.revision + 1,
    updatedAt: new Date().toISOString(),
  };
}
