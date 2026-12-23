import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProject, makeRoom, type Project } from '@/features/projects/model';
import { serializeProject } from '@/lib/project-transfer';
import { ProjectTransferControls } from './project-transfer-controls';
const project = makeProject(
  'My home',
  'm',
  makeRoom('Studio', 'custom', 4, 4, 'm'),
);
function backupFile(text: string) {
  const file = new File([text], 'backup.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => text });
  return file;
}
describe('import workflow', () => {
  it('validates and previews before importing a new identity', async () => {
    const user = userEvent.setup();
    const onImport = vi
      .fn<(project: Project) => Promise<boolean>>()
      .mockResolvedValue(true);
    render(
      <ProjectTransferControls
        project={project}
        disabled={false}
        onImport={onImport}
      />,
    );
    await user.upload(
      screen.getByLabelText('Import project JSON'),
      backupFile(serializeProject(project)),
    );
    expect(
      await screen.findByText('Backup validated. Review it before importing.'),
    ).toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole('button', { name: 'Import as new project' }),
    );
    expect(onImport).toHaveBeenCalledOnce();
    expect(onImport.mock.calls[0]?.[0]).not.toEqual(project);
    expect(await screen.findByText(/Imported My home/)).toBeInTheDocument();
  });
  it('displays invalid-file errors and permits retry without altering saved projects', async () => {
    const user = userEvent.setup();
    const onImport = vi
      .fn<(project: Project) => Promise<boolean>>()
      .mockResolvedValue(false);
    render(
      <ProjectTransferControls
        project={project}
        disabled={false}
        onImport={onImport}
      />,
    );
    const input = screen.getByLabelText('Import project JSON');
    await user.upload(input, backupFile('{'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'not valid JSON',
    );
    expect(onImport).not.toHaveBeenCalled();
    await user.upload(input, backupFile(serializeProject(project)));
    await user.click(
      await screen.findByRole('button', { name: 'Import as new project' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Existing projects are unchanged',
    );
    expect(
      screen.getByRole('button', { name: 'Import as new project' }),
    ).toBeEnabled();
  });
  it('cancels a preview and disables import during storage operations', async () => {
    const user = userEvent.setup();
    const onImport = vi
      .fn<(project: Project) => Promise<boolean>>()
      .mockResolvedValue(true);
    const { rerender } = render(
      <ProjectTransferControls
        project={project}
        disabled={false}
        onImport={onImport}
      />,
    );
    await user.upload(
      screen.getByLabelText('Import project JSON'),
      backupFile(serializeProject(project)),
    );
    await user.click(
      await screen.findByRole('button', { name: 'Cancel import' }),
    );
    expect(
      screen.queryByRole('button', { name: 'Import as new project' }),
    ).not.toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
    rerender(
      <ProjectTransferControls
        project={project}
        disabled
        onImport={onImport}
      />,
    );
    expect(screen.getByLabelText('Import project JSON')).toBeDisabled();
  });
});
