import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createFurniture, furnitureCatalog } from '@/lib/furniture';
import { emptyPlan } from '@/lib/floor-plan';
import { makeRoom } from '@/features/projects/model';
import { AnalyticsDashboard } from './analytics-dashboard';
class MockWorker {
  static instances: MockWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    MockWorker.instances.push(this);
  }
}
const room = makeRoom('Room', 'custom', 6, 5, 'm');
const item = createFurniture(furnitureCatalog[0]!, { x: 2, y: 2 }, room);
const populated = { ...room, layout: { ...emptyPlan(), furniture: [item] } };
beforeEach(() => {
  MockWorker.instances = [];
  vi.stubGlobal('Worker', MockWorker);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('submits per-piece prices, clears prices and edits the budget through editor commands', async () => {
  const user = userEvent.setup();
  const onApply = vi.fn(() => true);
  render(
    <AnalyticsDashboard
      room={populated}
      savedRoom={room}
      onApply={onApply}
      disabled={false}
    />,
  );
  const price = screen.getByLabelText(item.name);
  await user.type(price, '129.95');
  await user.click(
    within(price.closest('form')!).getByRole('button', { name: 'Update' }),
  );
  expect(onApply).toHaveBeenLastCalledWith({
    type: 'put-furniture',
    item: { ...item, priceCents: 12995 },
  });
  await user.clear(price);
  await user.click(
    within(price.closest('form')!).getByRole('button', { name: 'Update' }),
  );
  expect(onApply).toHaveBeenLastCalledWith({ type: 'put-furniture', item });
  const limit = screen.getByLabelText(/Room budget limit/);
  await user.type(limit, '1000');
  await user.click(
    within(limit.closest('form')!).getByRole('button', { name: 'Update' }),
  );
  expect(onApply).toHaveBeenLastCalledWith({
    type: 'set-budget',
    budget: { currency: 'USD', limitCents: 100000 },
  });
  await user.selectOptions(screen.getByLabelText('Currency'), 'INR');
  expect(onApply).toHaveBeenLastCalledWith({
    type: 'set-budget',
    budget: { currency: 'INR', limitCents: null },
  });
});
it('cancels stale jobs, hides outdated figures, and clears the timeout after success', async () => {
  vi.useFakeTimers();
  const props = {
    room: populated,
    savedRoom: room,
    onApply: vi.fn(() => true),
    disabled: false,
  };
  const { rerender, unmount } = render(<AnalyticsDashboard {...props} />);
  await act(async () => {
    vi.advanceTimersByTime(181);
  });
  const first = MockWorker.instances[0]!;
  const summary = {
    areaM2: 30,
    occupiedM2: 3,
    occupancyPct: 10,
    usablePct: 70,
    accessibility: 90,
  };
  act(() => first.onmessage?.({ data: { current: summary, saved: summary } }));
  expect(
    screen.getByText('Space analytics are up to date.'),
  ).toBeInTheDocument();
  await act(async () => {
    vi.advanceTimersByTime(31000);
  });
  expect(screen.queryByText(/timed out/)).not.toBeInTheDocument();
  rerender(
    <AnalyticsDashboard {...props} room={{ ...populated, widthM: 7 }} />,
  );
  expect(screen.getByText(/Calculating space analytics/)).toBeInTheDocument();
  act(() => first.onmessage?.({ data: { current: summary, saved: summary } }));
  expect(screen.getByText(/Calculating space analytics/)).toBeInTheDocument();
  await act(async () => {
    vi.advanceTimersByTime(181);
  });
  const second = MockWorker.instances[1]!;
  expect(second.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ room: expect.objectContaining({ widthM: 7 }) }),
  );
  unmount();
  expect(second.terminate).toHaveBeenCalled();
});
it('rejects invalid money and disables edits while saving', async () => {
  const user = userEvent.setup();
  const onApply = vi.fn(() => true);
  const { rerender } = render(
    <AnalyticsDashboard
      room={populated}
      savedRoom={room}
      onApply={onApply}
      disabled={false}
    />,
  );
  const input = screen.getByLabelText(item.name);
  await user.type(input, '-1');
  await user.click(within(input.closest('form')!).getByRole('button'));
  expect(screen.getByRole('alert')).toHaveTextContent('non-negative');
  expect(onApply).not.toHaveBeenCalled();
  rerender(
    <AnalyticsDashboard
      room={populated}
      savedRoom={room}
      onApply={onApply}
      disabled
    />,
  );
  expect(screen.getByLabelText(item.name)).toBeDisabled();
});

it('releases an analytics worker when sending a room throws', async () => {
  vi.useFakeTimers();
  class BrokenWorker extends MockWorker {
    postMessage = vi.fn(() => {
      throw new Error('clone failed');
    });
  }
  vi.stubGlobal('Worker', BrokenWorker);
  render(
    <AnalyticsDashboard
      room={populated}
      savedRoom={room}
      onApply={() => true}
      disabled={false}
    />,
  );
  await act(async () => {
    vi.advanceTimersByTime(181);
  });
  expect(MockWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Web Workers are unavailable',
  );
  await act(async () => {
    vi.advanceTimersByTime(31000);
  });
  expect(screen.getByRole('status')).toHaveTextContent(
    'Web Workers are unavailable',
  );
});
