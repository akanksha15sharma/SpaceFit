import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject, makeRoom } from '@/features/projects/model';
import { useProjectStore } from '@/features/projects/project-store';
import { listProjects, writeProject } from '@/features/projects/repository';
import { processWalkingRequest } from '@/lib/walking/protocol';
import type { WalkingResult } from '@/lib/walking/types';
import type { Point } from '@/lib/floor-plan';
import { startWalkingJob } from './walking-worker-client';
import { FloorPlanEditor } from './floor-plan-editor';
vi.mock('./walking-worker-client', () => ({ startWalkingJob: vi.fn() }));
vi.mock('./plan-canvas', () => ({
  PlanCanvas: ({
    onWalkPoint,
    walkingResult,
  }: {
    onWalkPoint?: (target: 'start' | 'goal', point: Point) => void;
    walkingResult?: WalkingResult | null;
  }) => (
    <div>
      <span>
        {walkingResult ? 'Walking overlay ready' : 'No walking overlay'}
      </span>
      <button onClick={() => onWalkPoint?.('start', { x: 1, y: 1 })}>
        Simulate walking start
      </button>
      <button onClick={() => onWalkPoint?.('goal', { x: 5, y: 3 })}>
        Simulate walking destination
      </button>
    </div>
  ),
}));
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  useProjectStore.setState({
    projects: [],
    status: 'idle',
    busy: false,
    error: null,
  });
  vi.mocked(startWalkingJob).mockImplementation((request, success, error) => {
    const timer = setTimeout(() => {
      const response = processWalkingRequest(request);
      if (response.type === 'result') success(response.result);
      else error(response.error);
    }, 0);
    return () => clearTimeout(timer);
  });
});
describe('editor walking workflow', () => {
  it('analyses and routes without dirtying the document or adding history', async () => {
    const project = makeProject(
      'Home',
      'm',
      makeRoom('Studio', 'custom', 6, 4, 'm'),
    );
    await writeProject(project, null);
    const router = createMemoryRouter(
      [
        {
          path: '/projects/:projectId/rooms/:roomId/edit',
          element: <FloorPlanEditor />,
        },
      ],
      {
        initialEntries: [
          `/projects/${project.id}/rooms/${project.rooms[0]!.id}/edit`,
        ],
      },
    );
    render(<RouterProvider router={router} />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Studio' });
    expect(startWalkingJob).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Walking space' }));
    await screen.findByText('Walking analysis is up to date.');
    expect(screen.getByText('Walking overlay ready')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Simulate walking start' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Simulate walking destination' }),
    );
    await screen.findByText('A shortest clearance-safe grid path was found.');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Save floor plan' }),
    ).toBeDisabled();
    expect((await listProjects())[0]).toEqual(project);
    await user.selectOptions(
      screen.getByLabelText('Walking clearance width'),
      '0.9',
    );
    await waitFor(() =>
      expect(
        vi.mocked(startWalkingJob).mock.calls.at(-1)?.[0].options.widthM,
      ).toBe(0.9),
    );
    await screen.findByText('Walking analysis is up to date.');
    await user.click(screen.getByRole('button', { name: 'Disable analysis' }));
    expect(screen.getByText('No walking overlay')).toBeVisible();
  });
});
