import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  SlidersHorizontal,
  Keyboard,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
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
      <div className="settings-grid">
        <section className="settings-panel">
          <SlidersHorizontal size={25} />
          <h2>Make it feel like you.</h2>
          <p>
            A quieter interface, with the details right where you need them.
          </p>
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
        <section className="settings-panel">
          <ShieldCheck size={25} />
          <h2>Your space. Your device.</h2>
          <p>
            Projects live in this browser. Keep a portable JSON backup before
            moving to another browser or domain.
          </p>
          <Button asChild variant="outline">
            <Link to="/projects">
              Manage project backups <ArrowUpRight />
            </Link>
          </Button>
        </section>
        <section className="settings-panel">
          <Keyboard size={25} />
          <h2>A few useful shortcuts.</h2>
          <p>
            When the 2D canvas is focused, keep your ideas moving with the
            keyboard.
          </p>
          <div className="shortcut-row">
            <span>Move selected furniture</span>
            <kbd>↑ ↓ ← →</kbd>
          </div>
          <div className="shortcut-row">
            <span>Rotate selected furniture</span>
            <kbd>R</kbd>
          </div>
          <div className="shortcut-row">
            <span>Remove selected furniture</span>
            <kbd>Delete</kbd>
          </div>
        </section>
        <section className="settings-panel">
          <h2>Keep the bigger picture.</h2>
          <p>
            Use the fit-room control to return to automatic framing. Collapse
            Furniture or Properties to give your canvas more room.
          </p>
          <p>
            Preview finishes and camera settings stay separate from your saved
            dimensions and layout history.
          </p>
          <Button asChild variant="outline">
            <Link to="/guide">
              Read the planning guide <ArrowUpRight />
            </Link>
          </Button>
        </section>
      </div>
    </>
  );
}
