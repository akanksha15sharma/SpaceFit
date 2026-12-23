import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeRoom } from '@/features/projects/model';
import { emptyPlan } from '@/lib/floor-plan';
import { analyseWalking } from '@/lib/walking/engine';
import { defaultWalkingOptions } from '@/lib/walking/types';
import { WalkingPanel } from './walking-panel';
const room = makeRoom('Room', 'custom', 6, 4, 'm');
function props(): ComponentProps<typeof WalkingPanel> {
  return {
    room,
    unit: 'm',
    enabled: false,
    onEnabled: vi.fn(),
    options: defaultWalkingOptions,
    onOptions: vi.fn(),
    state: { status: 'idle', result: null, error: null },
    mode: 'accessibility',
    onMode: vi.fn(),
    showHeatmap: true,
    onHeatmap: vi.fn(),
    showPath: true,
    onPath: vi.fn(),
    onPick: vi.fn(),
    onFocus: vi.fn(),
    onRetry: vi.fn(),
    previewing: false,
  };
}
describe('walking-space controls', () => {
  it('enables worker analysis and changes clearance, resolution and picking modes', async () => {
    const user = userEvent.setup(),
      parameters = props();
    const view = render(<WalkingPanel {...parameters} />);
    await user.click(
      screen.getByRole('button', { name: 'Enable walking analysis' }),
    );
    expect(parameters.onEnabled).toHaveBeenCalledWith(true);
    view.rerender(
      <WalkingPanel
        {...parameters}
        enabled
        state={{ status: 'pending', result: null, error: null }}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Web Worker');
    await user.selectOptions(
      screen.getByLabelText('Walking clearance width'),
      '0.9',
    );
    expect(parameters.onOptions).toHaveBeenCalledWith({
      ...defaultWalkingOptions,
      widthM: 0.9,
    });
    await user.selectOptions(screen.getByLabelText('Analysis grid'), '0.025');
    expect(parameters.onOptions).toHaveBeenCalledWith({
      ...defaultWalkingOptions,
      cellSizeM: 0.025,
    });
    await user.click(screen.getByRole('button', { name: 'Pick destination' }));
    expect(parameters.onPick).toHaveBeenCalledWith('goal');
  });
  it('sets exact imperial coordinates without changing the room document', async () => {
    const user = userEvent.setup(),
      parameters = props();
    render(<WalkingPanel {...parameters} unit="ft" enabled />);
    await user.click(
      screen.getByText('Set exact start and destination coordinates'),
    );
    await user.type(screen.getByLabelText('Destination X (ft)'), '10');
    await user.type(screen.getByLabelText('Destination Y (ft)'), '5');
    await user.click(screen.getByRole('button', { name: 'Set destination' }));
    expect(parameters.onOptions).toHaveBeenCalledWith({
      ...defaultWalkingOptions,
      goal: { x: 3.048, y: 1.524 },
    });
  });
  it('shows disconnected estimates, focuses regions, and pauses overlay messaging during drag previews', async () => {
    const user = userEvent.setup(),
      parameters = props();
    const document = {
      ...emptyPlan(),
      partitions: [
        {
          id: 'wall',
          start: { x: 3, y: 0 },
          end: { x: 3, y: 4 },
          thicknessM: 0.15,
        },
      ],
    };
    const result = analyseWalking(room, document, {
      ...defaultWalkingOptions,
      cellSizeM: 0.1,
      start: { kind: 'point', point: { x: 1, y: 2 } },
      goal: { x: 5, y: 2 },
    });
    render(
      <WalkingPanel
        {...parameters}
        enabled
        state={{ status: 'ready', result, error: null }}
        previewing
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('paused');
    expect(screen.getByText('Disconnected clear regions (1)')).toBeVisible();
    expect(screen.getByText(/No route connects/)).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Focus disconnected region' }),
    );
    expect(parameters.onFocus).toHaveBeenCalledWith(result.regions[0]!.point);
    expect(screen.getByText('Below clearance width')).toBeVisible();
  });
});
