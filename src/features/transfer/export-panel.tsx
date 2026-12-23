import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Project, Room } from '@/features/projects/model';
import {
  downloadBlob,
  safeFilename,
  serializeProject,
} from '@/lib/project-transfer';
import './transfer.css';
export function ExportPanel({
  project,
  room,
  disabled,
}: {
  project: Project;
  room: Room;
  disabled: boolean;
}) {
  const [format, setFormat] = useState('plan-png');
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function exportFile() {
    setRunning(true);
    setMessage('Preparing your download…');
    setError('');
    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      let blob: Blob;
      let filename: string;
      const roomFile = safeFilename(room.name);
      if (format === 'project-json') {
        const draft = {
          ...project,
          rooms: project.rooms.map((r) => (r.id === room.id ? room : r)),
        };
        blob = new Blob([serializeProject(draft)], {
          type: 'application/json',
        });
        filename = `${safeFilename(project.name)}.spacefit.json`;
      } else if (format.startsWith('budget-')) {
        const { budgetReport, budgetReportLines } =
          await import('@/lib/export/budget-report');
        if (format === 'budget-json') {
          blob = new Blob([JSON.stringify(budgetReport(room), null, 2)], {
            type: 'application/json',
          });
          filename = `${roomFile}-budget.json`;
        } else {
          const { textPdf } = await import('@/lib/export/pdf');
          blob = textPdf(
            `SpaceFit budget | ${room.name}`,
            budgetReportLines(room),
          );
          filename = `${roomFile}-budget.pdf`;
        }
      } else {
        const { renderPlanImage } = await import('@/lib/export/plan-image');
        const { canvasBlob, canvasPdf } = await import('@/lib/export/pdf');
        const canvas = renderPlanImage(room, project.unit);
        blob =
          format === 'plan-pdf'
            ? await canvasPdf(canvas, `SpaceFit floor plan | ${room.name}`)
            : await canvasBlob(canvas);
        filename = `${roomFile}-floor-plan.${format === 'plan-pdf' ? 'pdf' : 'png'}`;
      }
      downloadBlob(blob, filename);
      setMessage(`Download prepared: ${filename}`);
    } catch (error) {
      setMessage('');
      setError(
        error instanceof Error
          ? error.message
          : 'The export failed. Please retry.',
      );
    } finally {
      setRunning(false);
    }
  }
  return (
    <details className="transfer-panel">
      <summary>Export & backup</summary>
      <div className="transfer-content">
        <div>
          <h2>Take your space with you</h2>
          <p>
            Exports include the current draft. Save to keep changes in this
            browser. For a camera snapshot, open the 3D view.
          </p>
        </div>
        <div className="transfer-actions">
          <label>
            Export format
            <select
              value={format}
              disabled={running || disabled}
              onChange={(e) => setFormat(e.target.value)}
            >
              <option value="plan-png">2D floor plan · PNG</option>
              <option value="plan-pdf">2D floor plan · PDF</option>
              <option value="budget-pdf">Budget report · PDF</option>
              <option value="budget-json">Budget report · JSON</option>
              <option value="project-json">
                Complete project · JSON backup
              </option>
            </select>
          </label>
          <Button
            onClick={() => void exportFile()}
            disabled={disabled || running}
            aria-busy={running}
          >
            <Download size={16} />
            {running ? 'Exporting…' : 'Download export'}
          </Button>
        </div>
        <p role="status">{message}</p>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
