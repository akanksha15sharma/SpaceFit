import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ViewerLoadBoundary } from './viewer-load-boundary';
it('keeps surrounding draft state available when a renderer chunk fails', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const onBack = vi.fn();
    function Broken(): never {
      throw new Error('Failed to fetch dynamically imported module');
    }
    render(
      <div>
        <input aria-label="Draft name" defaultValue="Unsaved room" />
        <ViewerLoadBoundary onBack={onBack}>
          <Broken />
        </ViewerLoadBoundary>
      </div>,
    );
    expect(screen.getByLabelText('Draft name')).toHaveValue('Unsaved room');
    expect(screen.getByRole('alert')).toHaveTextContent(
      '3D viewer could not load',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Continue in 2D' }),
    );
    expect(onBack).toHaveBeenCalledOnce();
  } finally {
    error.mockRestore();
  }
});
