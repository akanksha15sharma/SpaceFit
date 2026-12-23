import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeRoom } from '@/features/projects/model';
import { createFurniture, furnitureCatalog } from '@/lib/furniture';
import { emptyPlan } from '@/lib/floor-plan';
import {
  defaultCollisionOptions,
  detectConflicts,
} from '@/lib/collision/engine';
import { ConflictPanel } from './conflict-panel';
import { conflictDescription } from './conflict-description';
const room = makeRoom('Room', 'custom', 8, 8, 'm');
const a = {
  ...createFurniture(furnitureCatalog[0]!, { x: 3, y: 3 }, room),
  id: 'a',
  name: 'Reading sofa',
};
const b = { ...a, id: 'b', name: 'Second sofa', xM: 3.2 };
const plan = { ...emptyPlan(), furniture: [a, b] };
describe('actionable placement checks', () => {
  it('describes an overlap, provides a movement hint and focuses its affected item', async () => {
    const user = userEvent.setup();
    const onFocus = vi.fn();
    const conflicts = detectConflicts(room, plan);
    render(
      <ConflictPanel
        conflicts={conflicts}
        room={room}
        plan={plan}
        unit="m"
        options={defaultCollisionOptions}
        onOptions={vi.fn()}
        onFocus={onFocus}
        previewing={false}
      />,
    );
    expect(screen.getByText('Furniture overlap')).toBeVisible();
    expect(screen.getByText(/Try moving it/).textContent).toMatch(
      /\d+\.\d+ m (left|right|up|down)/,
    );
    await user.click(
      screen.getByRole('button', { name: 'Inspect Reading sofa' }),
    );
    expect(onFocus).toHaveBeenCalledWith({ kind: 'furniture', id: 'a' });
  });
  it('updates canonical-metre settings while showing imperial labels', async () => {
    const user = userEvent.setup(),
      onOptions = vi.fn();
    render(
      <ConflictPanel
        conflicts={[]}
        room={room}
        plan={plan}
        unit="ft"
        options={defaultCollisionOptions}
        onOptions={onOptions}
        onFocus={vi.fn()}
        previewing={false}
      />,
    );
    expect(
      screen.getByText('No conflicts found under these checks.'),
    ).toBeVisible();
    await user.selectOptions(
      screen.getByLabelText('Minimum furniture gap'),
      '0.9',
    );
    expect(onOptions).toHaveBeenCalledWith({
      ...defaultCollisionOptions,
      clearanceM: 0.9,
    });
    expect(screen.getByLabelText('Minimum furniture gap')).toHaveTextContent(
      '2.95 ft',
    );
  });
  it('reports measured gaps and an actionable deficit without claiming code compliance', () => {
    const spaced = { ...plan, furniture: [a, { ...b, xM: 5.5 }] };
    const conflicts = detectConflicts(room, spaced);
    const description = conflictDescription(
      conflicts.find((c) => c.kind === 'clearance')!,
      room,
      spaced,
      'm',
    );
    expect(description.message).toContain('0.30 m');
    expect(description.action).toContain('0.30 m');
  });
  it('turns off live announcements during continuous previews', () => {
    render(
      <ConflictPanel
        conflicts={detectConflicts(room, plan)}
        room={room}
        plan={plan}
        unit="m"
        options={defaultCollisionOptions}
        onOptions={vi.fn()}
        onFocus={vi.fn()}
        previewing
      />,
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'off');
    expect(screen.getByRole('status')).toHaveTextContent('Live preview');
  });
});
