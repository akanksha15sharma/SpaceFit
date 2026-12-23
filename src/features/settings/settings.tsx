import { useWorkspaceStore } from '@/features/workspace/workspace-store';
export function Settings() {
  const compact = useWorkspaceStore((s) => s.compactCards);
  const setCompact = useWorkspaceStore((s) => s.setCompactCards);
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">MAKE YOURSELF AT HOME</div>
          <h1>Workspace settings</h1>
          <p>Small preferences for a more comfortable workspace.</p>
        </div>
      </section>
      <section className="settings-panel">
        <h2>Appearance</h2>
        <div className="setting-row">
          <div>
            <label htmlFor="compact">Compact furniture cards</label>
            <p>Use smaller furniture previews in the design library.</p>
          </div>
          <input
            id="compact"
            type="checkbox"
            checked={compact}
            onChange={(e) => setCompact(e.target.checked)}
          />
        </div>
        <p className="preview-note">
          This preference is saved in this browser. No account or server is
          connected.
        </p>
      </section>
    </>
  );
}
