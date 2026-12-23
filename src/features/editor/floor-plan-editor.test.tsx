import { createFurniture, furnitureCatalog } from '@/lib/furniture';
import { emptyPlan, type EditCommand } from '@/lib/floor-plan';
import { revise } from '@/features/projects/project-store';
import type { Room } from '@/features/projects/model';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject, makeRoom, type Project } from '@/features/projects/model';
import { listProjects, writeProject } from '@/features/projects/repository';
import { useProjectStore } from '@/features/projects/project-store';
import { FloorPlanEditor } from './floor-plan-editor';
// Canvas rendering and pointer hit testing require a browser. These tests cover inspector/save orchestration.
vi.mock('./plan-canvas', () => ({
  PlanCanvas: ({
    room,
    onPreview,
    onEdit,
  }: {
    room: Room;
    onPreview?: (command: EditCommand | null) => void;
    onEdit: (command: EditCommand) => boolean;
  }) => {
    const a = room.layout?.furniture?.find((item) => item.id === 'preview-a'),
      b = room.layout?.furniture?.find((item) => item.id === 'preview-b');
    const command: EditCommand | null =
      a && b
        ? { type: 'put-furniture', item: { ...a, xM: b.xM, yM: b.yM } }
        : null;
    return (
      <div aria-label="Canvas test boundary">
        <button
          onClick={() => {
            if (command) onPreview?.(command);
          }}
        >
          Simulate drag preview
        </button>
        <button onClick={() => onPreview?.(null)}>Cancel drag preview</button>
        <button
          onClick={() => {
            if (command) onEdit(command);
          }}
        >
          Commit drag preview
        </button>
      </div>
    );
  },
}));
let project: Project;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  useProjectStore.setState({
    projects: [],
    status: 'idle',
    busy: false,
    error: null,
  });
  project = makeProject('Home', 'm', makeRoom('Studio', 'custom', 6, 4, 'm'));
  await writeProject(project, null);
});
function openEditor() {
  const router = createMemoryRouter(
    [
      {
        path: '/projects/:projectId/rooms/:roomId/edit',
        element: <FloorPlanEditor />,
      },
      { path: '/projects', element: <h1>Project list</h1> },
    ],
    {
      initialEntries: [
        `/projects/${project.id}/rooms/${project.rooms[0]!.id}/edit`,
      ],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}
describe('floor plan inspector', () => {
  it('edits dimensions, adds an opening, undoes and redoes, then saves to IndexedDB', async () => {
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await user.clear(screen.getByLabelText('Width (m)'));
    await user.type(screen.getByLabelText('Width (m)'), '7');
    await user.click(screen.getByRole('button', { name: 'Apply dimensions' }));
    await user.click(screen.getByRole('button', { name: /north wall/ }));
    await user.click(screen.getByRole('button', { name: 'Add door' }));
    expect(
      screen.getByRole('heading', { name: 'Door properties' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(
      screen.queryByRole('heading', { name: 'Door properties' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Redo' }));
    await user.click(screen.getByRole('button', { name: 'Save floor plan' }));
    await screen.findByText('Floor plan saved in this browser.');
    const stored = (await listProjects())[0]!;
    expect(stored.rooms[0]?.widthM).toBe(7);
    expect(stored.rooms[0]?.layout?.openings).toHaveLength(1);
    expect(stored.revision).toBe(1);
  });
  it('supports numeric partition edits and removal with undo', async () => {
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await user.click(screen.getByRole('button', { name: 'Add partition' }));
    await user.clear(screen.getByLabelText('End Y (m)'));
    await user.type(screen.getByLabelText('End Y (m)'), '3');
    await user.click(screen.getByRole('button', { name: 'Apply wall' }));
    expect(screen.getByLabelText('End Y (m)')).toHaveValue(3);
    await user.click(screen.getByRole('button', { name: 'Remove partition' }));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await user.click(screen.getByRole('button', { name: /Partition 1/ }));
    expect(screen.getByLabelText('End Y (m)')).toHaveValue(3);
  });
  it('blocks route navigation until unsaved edits are explicitly discarded', async () => {
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await user.click(screen.getByRole('button', { name: 'Add partition' }));
    await user.click(screen.getByRole('link', { name: 'My spaces' }));
    const warning = await screen.findByRole('alert');
    expect(
      within(warning).getByText('Leave with unsaved changes?'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.getByRole('heading', { name: 'Studio' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'My spaces' }));
    await user.click(screen.getByRole('button', { name: 'Discard and leave' }));
    await screen.findByRole('heading', { name: 'Project list' });
    expect((await listProjects())[0]?.rooms[0]?.layout).toBeUndefined();
  });
  it('filters catalog pieces, edits furniture, duplicates, deletes, undoes and saves', async () => {
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await user.selectOptions(
      screen.getByLabelText('Furniture category'),
      'Office',
    );
    expect(
      screen.queryByRole('button', { name: 'Add Three-seat sofa' }),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Search furniture'), 'desk');
    expect(
      screen.getByRole('button', { name: 'Add Writing desk' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Add Office chair' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Writing desk' }));
    expect(
      screen.getByRole('heading', { name: 'Furniture properties' }),
    ).toBeVisible();
    await user.clear(screen.getByLabelText('Furniture name'));
    await user.type(screen.getByLabelText('Furniture name'), 'Focus desk');
    await user.clear(screen.getByLabelText('Furniture width (m)'));
    await user.type(screen.getByLabelText('Furniture width (m)'), '1.6');
    await user.click(screen.getByRole('button', { name: 'Apply furniture' }));
    await user.click(screen.getByRole('button', { name: 'Rotate 90°' }));
    expect(screen.getByLabelText('Rotation (degrees)')).toHaveValue(90);
    await user.click(
      screen.getByRole('button', { name: 'Duplicate furniture' }),
    );
    expect(screen.getByLabelText('Furniture name')).toHaveValue(
      'Focus desk (copy)',
    );
    await user.click(screen.getByRole('button', { name: 'Remove furniture' }));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByLabelText('Furniture name')).toHaveValue(
      'Focus desk (copy)',
    );
    await user.click(screen.getByRole('button', { name: 'Save floor plan' }));
    await screen.findByText('Floor plan saved in this browser.');
    const stored = (await listProjects())[0]!.rooms[0]!.layout!.furniture!;
    expect(stored).toHaveLength(2);
    expect(stored[0]?.name).toBe('Focus desk');
    expect(stored[0]?.widthM).toBe(1.6);
    expect(stored[0]?.rotationDeg).toBe(90);
    expect(stored[0]?.id).not.toBe(stored[1]?.id);
  });
  it('rejects invalid furniture edits without changing or losing the current draft', async () => {
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await user.click(
      screen.getByRole('button', { name: 'Add Three-seat sofa' }),
    );
    await user.clear(screen.getByLabelText('Furniture width (m)'));
    await user.type(screen.getByLabelText('Furniture width (m)'), '9');
    await user.click(screen.getByRole('button', { name: 'Apply furniture' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('footprint');
    expect(screen.getByLabelText('Furniture width (m)')).toHaveValue(9);
    await user.click(screen.getByRole('button', { name: 'Save floor plan' }));
    await screen.findByText('Floor plan saved in this browser.');
    expect(
      (await listProjects())[0]?.rooms[0]?.layout?.furniture?.[0]?.widthM,
    ).toBe(2.2);
  });
  it('recomputes conflicts through duplication, undo, property changes and saved reload', async () => {
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await user.click(
      screen.getByRole('button', { name: 'Add Three-seat sofa' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Duplicate furniture' }),
    );
    const checks = screen.getByRole('region', { name: 'Placement checks' });
    expect(within(checks).getByText('Furniture overlap')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(
      within(checks).queryByText('Furniture overlap'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Redo' }));
    expect(within(checks).getByText('Furniture overlap')).toBeVisible();
    await user.clear(screen.getByLabelText('Centre Y (m)'));
    await user.type(screen.getByLabelText('Centre Y (m)'), '3.4');
    await user.click(screen.getByRole('button', { name: 'Apply furniture' }));
    expect(
      within(checks).queryByText('Furniture overlap'),
    ).not.toBeInTheDocument();
    expect(within(checks).getByText('Furniture clearance')).toBeVisible();
    await user.selectOptions(
      screen.getByLabelText('Minimum furniture gap'),
      '0',
    );
    expect(
      within(checks).queryByText('Furniture clearance'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save floor plan' }));
    await screen.findByText('Floor plan saved in this browser.');
    const saved = (await listProjects())[0]!.rooms[0]!;
    expect(saved.layout!.furniture).toHaveLength(2);
    expect('conflicts' in saved.layout!).toBe(false);
  });
  it('shows live conflicts without changing history or persistence until drag end', async () => {
    const room = project.rooms[0]!;
    const a = {
        ...createFurniture(furnitureCatalog[0]!, { x: 3, y: 1 }, room),
        id: 'preview-a',
      },
      b = {
        ...createFurniture(furnitureCatalog[0]!, { x: 3, y: 3 }, room),
        id: 'preview-b',
      };
    project = revise(project, {
      rooms: [{ ...room, layout: { ...emptyPlan(), furniture: [a, b] } }],
    });
    await writeProject(project, 0);
    const user = userEvent.setup();
    openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    const checks = screen.getByRole('region', { name: 'Placement checks' });
    expect(
      within(checks).queryByText('Furniture overlap'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await user.click(
      screen.getByRole('button', { name: 'Simulate drag preview' }),
    );
    await within(checks).findByText('Furniture overlap');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Save floor plan' }),
    ).toBeDisabled();
    expect(
      (await listProjects())[0]?.rooms[0]?.layout?.furniture?.[0]?.yM,
    ).toBe(1);
    await user.click(
      screen.getByRole('button', { name: 'Cancel drag preview' }),
    );
    await waitFor(() =>
      expect(
        within(checks).queryByText('Furniture overlap'),
      ).not.toBeInTheDocument(),
    );
    await user.click(
      screen.getByRole('button', { name: 'Simulate drag preview' }),
    );
    await within(checks).findByText('Furniture overlap');
    await user.click(
      screen.getByRole('button', { name: 'Commit drag preview' }),
    );
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(
      within(checks).queryByText('Furniture overlap'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });
  it('shows a missing room without creating or overwriting data', async () => {
    const router = openEditor();
    await screen.findByRole('heading', { name: 'Studio' });
    await router.navigate(`/projects/${project.id}/rooms/missing/edit`);
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Room not found.' }),
      ).toBeVisible(),
    );
  });
});

it('collapses panels without losing inspector drafts, filters or adding document history', async () => {
  const user = userEvent.setup();
  openEditor();
  await screen.findByRole('heading', { name: 'Studio' });
  const width = screen.getByLabelText('Width (m)');
  await user.clear(width);
  await user.type(width, '7.5');
  await user.selectOptions(
    screen.getByLabelText('Furniture category'),
    'Office',
  );
  await user.click(screen.getByRole('button', { name: 'Properties' }));
  expect(width).not.toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Properties' }));
  expect(screen.getByLabelText('Width (m)')).toHaveValue(7.5);
  await user.click(screen.getByRole('button', { name: 'Furniture' }));
  expect(screen.getByRole('button', { name: 'Furniture' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await user.click(screen.getByRole('button', { name: 'Furniture' }));
  expect(screen.getByLabelText('Furniture category')).toHaveValue('Office');
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Save floor plan' }),
  ).toBeDisabled();
});
