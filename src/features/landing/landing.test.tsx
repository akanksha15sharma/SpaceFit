import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Landing } from './landing';
import { RoomPreview } from './room-preview';
describe('room planning preview', () => {
  it('switches room, arrangement, and furniture orientation', async () => {
    const user = userEvent.setup();
    render(<RoomPreview />);
    expect(
      screen.getByRole('img', { name: /Living room, open and airy/ }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Bedroom' }));
    expect(screen.getByRole('button', { name: 'Bedroom' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Cozy & connected' }));
    await user.click(screen.getByRole('button', { name: 'Rotate bed' }));
    expect(
      screen.getByRole('img', {
        name: 'Bedroom, cozy and connected layout, bed rotated',
      }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Home office' }));
    expect(
      screen.getByRole('img', {
        name: /Home office, cozy and connected layout, desk in original position/,
      }),
    ).toBeVisible();
  });
});
describe('landing page', () => {
  it('provides a workspace link and explains local storage in the FAQ', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('link', { name: /Enter workspace/ }),
    ).toHaveAttribute('href', '/workspace');
    await user.click(screen.getByText('Do I need to create an account?'));
    expect(
      screen.getByText(/Projects and rooms are saved locally in IndexedDB/),
    ).toBeVisible();
  });
});
