import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Room } from '@/features/projects/model';
import { RoomPreview } from './room-preview';
vi.mock('@/features/viewer/room-viewer-3d', () => ({
  default: ({ room, onBack }: { room: Room; onBack: () => void }) => (
    <div>
      <h3>{room.name} 3D demo</h3>
      <button onClick={onBack}>Exit live demo</button>
    </div>
  ),
}));
it('opens a live viewer, synchronizes room choice and returns to the concept preview', async () => {
  const user = userEvent.setup();
  render(<RoomPreview />);
  await user.click(screen.getByRole('button', { name: 'Explore 3D' }));
  expect(
    await screen.findByRole('heading', { name: 'Living room 3D demo' }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Bedroom' }));
  expect(
    screen.getByRole('heading', { name: 'Bedroom 3D demo' }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Exit live demo' }));
  expect(
    screen.getByRole('img', { name: /Bedroom, open and airy/ }),
  ).toBeInTheDocument();
});
