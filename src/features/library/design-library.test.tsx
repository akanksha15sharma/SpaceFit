import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { DesignLibrary } from './design-library';
it('filters the actual editor catalog, converts dimensions and recovers from empty results', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <DesignLibrary />
    </MemoryRouter>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('15 pieces');
  await user.selectOptions(
    screen.getByLabelText('Furniture category'),
    'Office',
  );
  expect(screen.getByRole('status')).toHaveTextContent('2 pieces');
  await user.type(screen.getByLabelText('Search furniture'), 'desk');
  expect(
    screen.getByRole('heading', { name: 'Writing desk' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: 'Office chair' }),
  ).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Dimension units'), 'ft');
  expect(screen.getByText('4.59 ft wide × 2.30 ft deep')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Search furniture'), 'absent');
  expect(
    screen.getByRole('heading', { name: 'No furniture matches.' }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByRole('status')).toHaveTextContent('15 pieces');
});
