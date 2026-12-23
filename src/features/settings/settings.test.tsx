import { MemoryRouter } from 'react-router-dom';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { Settings } from './settings';
import { useWorkspaceStore } from '@/features/workspace/workspace-store';
describe('workspace preferences', () => {
  beforeEach(() => {
    localStorage.clear();
    useWorkspaceStore.setState({ compactCards: false });
  });
  it('updates the setting and restores it from browser storage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    );
    const checkbox = screen.getByRole('checkbox', {
      name: 'Compact furniture cards',
    });
    expect(checkbox).not.toBeChecked();
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    const saved = localStorage.getItem('spacefit-preferences')!;
    act(() => useWorkspaceStore.setState({ compactCards: false }));
    localStorage.setItem('spacefit-preferences', saved);
    await act(async () => {
      await useWorkspaceStore.persist.rehydrate();
    });
    expect(checkbox).toBeChecked();
  });
  it('persists a user preference independently of component mounting', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('checkbox'));
    unmount();
    expect(
      JSON.parse(localStorage.getItem('spacefit-preferences') ?? '{}').state
        .compactCards,
    ).toBe(true);
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
  });
});
