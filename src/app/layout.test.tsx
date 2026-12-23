import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ProjectWorkspace } from '@/features/projects/project-workspace';
import userEvent from '@testing-library/user-event';
import { Layout } from './layout';
import { Overview } from '@/features/workspace/overview';
describe('workspace navigation', () => {
  it('navigates from the overview to the honest project empty state', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Overview />} />
            <Route path="projects" element={<ProjectWorkspace />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: 'Make room for better living.' }),
    ).toBeVisible();
    await user.click(
      screen.getByRole('link', { name: /Explore your workspace/ }),
    );
    expect(screen.getByRole('heading', { name: 'My spaces' })).toBeVisible();
    expect(
      await screen.findByText(/There are no saved spaces yet/),
    ).toBeVisible();
  });
});

it('exposes navigation state and restores keyboard focus when closed with Escape', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <Layout />
    </MemoryRouter>,
  );
  const toggle = screen.getByRole('button', { name: 'Toggle navigation' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  screen.getByRole('button', { name: 'Close navigation' }).focus();
  await user.keyboard('{Escape}');
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(toggle).toHaveFocus();
});
