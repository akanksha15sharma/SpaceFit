import { render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { DocumentMetadata } from './document-metadata';
afterEach(() => {
  vi.unstubAllEnvs();
  document.head.querySelector('link[rel="canonical"]')?.remove();
});
it('updates route titles, removes private canonical URLs and restores landing metadata', async () => {
  vi.stubEnv('VITE_SITE_URL', 'https://spacefit.test');
  vi.stubEnv('VITE_SITE_INDEXABLE', 'true');
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <DocumentMetadata />
      <Link to="/projects/private/rooms/room/edit">Editor</Link>
      <Link to="/">Home</Link>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index,follow',
    ),
  );
  expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://spacefit.test/',
  );
  await user.click(screen.getByRole('link', { name: 'Editor' }));
  expect(document.title).toBe('Room editor | SpaceFit');
  expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex,nofollow',
  );
  await user.click(screen.getByRole('link', { name: 'Home' }));
  expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://spacefit.test/',
  );
});
