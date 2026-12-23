import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Project } from '@/features/projects/model';
import {
  downloadBlob,
  MAX_IMPORT_BYTES,
  parseProjectBackup,
  prepareImportedProject,
  safeFilename,
  serializeProject,
} from '@/lib/project-transfer';
import './transfer.css';
export function ProjectTransferControls({
  project,
  disabled,
  onImport,
}: {
  project: Project | undefined;
  disabled: boolean;
  onImport: (project: Project) => Promise<boolean>;
}) {
  const [candidate, setCandidate] = useState<Project | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const generation = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  async function read(file: File) {
    const id = ++generation.current;
    setPending(true);
    setCandidate(null);
    setError('');
    setMessage('Reading and validating backup…');
    try {
      if (file.size > MAX_IMPORT_BYTES)
        throw new Error('Choose a JSON file smaller than 5 MB.');
      const parsed = parseProjectBackup(await file.text());
      if (id !== generation.current) return;
      setCandidate(parsed);
      setMessage('Backup validated. Review it before importing.');
    } catch (error) {
      if (id === generation.current) {
        setMessage('');
        setError(
          error instanceof Error ? error.message : 'Could not read this file.',
        );
      }
    } finally {
      if (id === generation.current) setPending(false);
      if (input.current) input.current.value = '';
    }
  }
  async function confirm() {
    if (!candidate) return;
    setPending(true);
    setError('');
    try {
      const imported = prepareImportedProject(candidate);
      if (!(await onImport(imported)))
        throw new Error(
          'Could not save the imported project. Existing projects are unchanged.',
        );
      setMessage(`Imported ${candidate.name} as a new project.`);
      setCandidate(null);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Import failed.');
    } finally {
      setPending(false);
    }
  }
  function backup() {
    if (!project) return;
    try {
      downloadBlob(
        new Blob([serializeProject(project)], { type: 'application/json' }),
        `${safeFilename(project.name)}.spacefit.json`,
      );
      setMessage('Project backup download prepared.');
      setError('');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Backup failed.');
    }
  }
  return (
    <section
      className="transfer-panel workspace-transfer"
      aria-label="Project backup and import"
    >
      <div className="transfer-content">
        <div>
          <h2>Project backups</h2>
          <p>
            Keep a portable copy or restore a SpaceFit JSON backup. Imports
            create a new project; existing spaces stay intact.
          </p>
        </div>
        <div className="transfer-actions">
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            aria-label="Import project JSON"
            disabled={disabled || pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void read(file);
            }}
          />
          <Button
            variant="outline"
            disabled={disabled || pending}
            onClick={() => input.current?.click()}
          >
            <Upload size={16} />
            {pending ? 'Processing…' : 'Choose JSON backup'}
          </Button>
          <Button
            variant="outline"
            disabled={disabled || pending || !project}
            onClick={backup}
          >
            <Download size={16} />
            Export selected project JSON
          </Button>
        </div>
        {candidate && (
          <div className="import-preview">
            <h3>{candidate.name}</h3>
            <p>
              {candidate.rooms.length} rooms ·{' '}
              {candidate.rooms.reduce(
                (sum, r) => sum + (r.layout?.furniture?.length ?? 0),
                0,
              )}{' '}
              furniture pieces · geometry, prices and budget settings included.
            </p>
            <div className="transfer-actions">
              <Button
                disabled={disabled || pending}
                onClick={() => void confirm()}
              >
                Import as new project
              </Button>
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  setCandidate(null);
                  setMessage('Import cancelled.');
                }}
              >
                Cancel import
              </Button>
            </div>
          </div>
        )}
        <p role="status">{message}</p>
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
