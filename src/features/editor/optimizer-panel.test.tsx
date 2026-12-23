import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { makeRoom } from '@/features/projects/model';
import { OptimizerPanel } from './optimizer-panel';
afterEach(() => vi.unstubAllGlobals());
it('terminates a worker and clears the job when posting the room fails', async () => {
  const terminate = vi.fn();
  class BrokenWorker {
    terminate = terminate;
    postMessage() {
      throw new Error('clone failed');
    }
  }
  vi.stubGlobal('Worker', BrokenWorker);
  const user = userEvent.setup();
  render(
    <OptimizerPanel
      room={makeRoom('Room', 'custom', 4, 4, 'm')}
      onApply={() => true}
      disabled={false}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Generate layouts' }));
  expect(terminate).toHaveBeenCalledOnce();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Web Workers are unavailable',
  );
  expect(
    screen.getByRole('button', { name: 'Generate layouts' }),
  ).toBeEnabled();
});
