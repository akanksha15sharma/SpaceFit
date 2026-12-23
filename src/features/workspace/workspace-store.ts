import { create } from 'zustand';
import { persist } from 'zustand/middleware';
interface WorkspaceState {
  compactCards: boolean;
  setCompactCards: (value: boolean) => void;
}
export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      compactCards: false,
      setCompactCards: (compactCards) => set({ compactCards }),
    }),
    {
      name: 'spacefit-preferences',
      version: 1,
      partialize: ({ compactCards }) => ({ compactCards }),
    },
  ),
);
