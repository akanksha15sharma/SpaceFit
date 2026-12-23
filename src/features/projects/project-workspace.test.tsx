import { MemoryRouter } from 'react-router-dom';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProjectWorkspace } from './project-workspace';
import { useProjectStore } from './project-store';
import { listProjects } from './repository';
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  useProjectStore.setState({
    projects: [],
    status: 'idle',
    busy: false,
    error: null,
  });
});
describe('project workflow', () => {
  it('creates a room, renames and duplicates its project, confirms deletion, and restores saved data', async () => {
    const user = userEvent.setup();
    const view = render(
      <MemoryRouter>
        <ProjectWorkspace />
      </MemoryRouter>,
    );
    await screen.findByText(/There are no saved spaces yet/);
    await user.click(
      screen.getByRole('button', { name: 'Create your first project' }),
    );
    await user.selectOptions(screen.getByLabelText('Room template'), 'office');
    await user.clear(screen.getByLabelText('Width (m)'));
    await user.type(screen.getByLabelText('Width (m)'), '5');
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    expect(
      await screen.findByRole('heading', { name: 'My first space' }),
    ).toBeVisible();
    expect(screen.getByText('16.00 m²')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Rename project' }));
    const detail = screen.getByRole('region', { name: 'Selected project' });
    await user.clear(within(detail).getByLabelText('Project name'));
    await user.type(within(detail).getByLabelText('Project name'), 'Studio');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByRole('heading', { name: 'Studio' });
    await user.click(screen.getByRole('button', { name: 'Duplicate' }));
    await screen.findByRole('heading', { name: 'Studio (copy)' });
    await user.click(screen.getByRole('button', { name: 'Delete project' }));
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(await listProjects()).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Delete project' }));
    await user.click(
      screen.getByRole('button', { name: 'Delete permanently' }),
    );
    await waitFor(() =>
      expect(useProjectStore.getState().projects).toHaveLength(1),
    );
    view.unmount();
    useProjectStore.setState({ projects: [], status: 'idle' });
    render(
      <MemoryRouter>
        <ProjectWorkspace />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Studio' }),
    ).toBeVisible();
  });
  it('converts dimensions when units change and preserves a room edit', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProjectWorkspace />
      </MemoryRouter>,
    );
    await screen.findByText(/There are no saved spaces yet/);
    await user.click(
      screen.getByRole('button', { name: 'Create your first project' }),
    );
    await user.selectOptions(screen.getByLabelText('Measurement units'), 'ft');
    expect(
      Number((screen.getByLabelText('Width (ft)') as HTMLInputElement).value),
    ).toBeCloseTo(17.7165, 3);
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    await screen.findByRole('heading', { name: 'My first space' });
    await user.click(screen.getByRole('button', { name: 'Edit Living room' }));
    await user.clear(screen.getByLabelText('Room name'));
    await user.type(screen.getByLabelText('Room name'), 'Lounge');
    await user.click(screen.getByRole('button', { name: 'Save room' }));
    expect(
      await screen.findByRole('heading', { name: 'Lounge' }),
    ).toBeVisible();
    expect((await listProjects())[0]?.rooms[0]?.widthM).toBeCloseTo(5.4);
    await user.selectOptions(screen.getByLabelText('Display units'), 'm');
    await waitFor(() => expect(useProjectStore.getState().busy).toBe(false));
    expect((await listProjects())[0]?.rooms[0]?.widthM).toBeCloseTo(5.4);
    await user.click(screen.getByRole('button', { name: 'Add room' }));
    await user.selectOptions(screen.getByLabelText('Room template'), 'bedroom');
    await user.clear(screen.getByLabelText('Width (m)'));
    await user.type(screen.getByLabelText('Width (m)'), '101');
    const form = screen
      .getByRole('heading', { name: 'Add a room' })
      .closest('section')!;
    await user.click(within(form).getByRole('button', { name: 'Add room' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Each dimension must be between',
    );
    expect((await listProjects())[0]?.rooms).toHaveLength(1);
    await user.clear(screen.getByLabelText('Width (m)'));
    await user.type(screen.getByLabelText('Width (m)'), '4.2');
    await user.click(within(form).getByRole('button', { name: 'Add room' }));
    await screen.findByRole('heading', { name: 'Bedroom' });
    expect((await listProjects())[0]?.rooms).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Delete Bedroom' }));
    await user.click(
      screen.getByRole('button', { name: 'Delete permanently' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Bedroom' }),
      ).not.toBeInTheDocument(),
    );
    expect((await listProjects())[0]?.rooms).toHaveLength(1);
  });
});
