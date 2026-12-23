import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan } from '@/lib/floor-plan';
import { createFurniture, furnitureCatalog } from '@/lib/furniture';
import { makeRoom } from '@/features/projects/model';
import { PlanCanvas } from './plan-canvas';
import { furnitureDragType } from './furniture-catalog';
// The native drop/keyboard boundary is real; Konva drawing is outside jsdom's scope.
vi.mock('react-konva', () => {
  const Container = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  );
  const Shape = () => null;
  return {
    Stage: Container,
    Layer: Container,
    Group: Container,
    Line: Shape,
    Rect: Shape,
    Circle: Shape,
    Text: Shape,
    Shape,
    Ellipse: Shape,
  };
});
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const room = makeRoom('Room', 'custom', 6, 5, 'm');
function setup(disabled = false) {
  const item = createFurniture(furnitureCatalog[0]!, { x: 3, y: 2.5 }, room);
  const onEdit = vi.fn().mockReturnValue(true);
  const onFurnitureDrop = vi.fn();
  render(
    <PlanCanvas
      room={room}
      plan={{ ...emptyPlan(), furniture: [item] }}
      unit="m"
      view={{ x: 20, y: 30, scale: 100 }}
      onView={vi.fn()}
      tool="select"
      selection={{ kind: 'furniture', id: item.id }}
      onSelect={vi.fn()}
      step={0.25}
      snapping
      onEdit={onEdit}
      onSize={vi.fn()}
      onFurnitureDrop={onFurnitureDrop}
      onError={vi.fn()}
      disabled={disabled}
    />,
  );
  const canvas = screen.getByRole('group', {
    name: 'Interactive floor plan canvas',
  });
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(40, 60, 800, 540),
  );
  return { canvas, item, onEdit, onFurnitureDrop };
}
function drop(canvas: HTMLElement, id: string) {
  const event = createEvent.drop(canvas, {
    dataTransfer: { getData: () => id, types: [furnitureDragType] },
  });
  Object.defineProperties(event, {
    clientX: { value: 260 },
    clientY: { value: 290 },
  });
  fireEvent(canvas, event);
}
describe('native furniture placement boundary', () => {
  it('accepts catalog drops and converts the client position through pan and zoom', () => {
    const { canvas, onFurnitureDrop } = setup();
    const dataTransfer = { types: [furnitureDragType], dropEffect: 'none' };
    fireEvent.dragOver(canvas, { dataTransfer });
    expect(dataTransfer.dropEffect).toBe('copy');
    expect(canvas).toHaveClass('furniture-drop-active');
    drop(canvas, 'sofa-three');
    expect(onFurnitureDrop).toHaveBeenCalledWith(furnitureCatalog[0], {
      x: 2,
      y: 2,
    });
    expect(canvas).not.toHaveClass('furniture-drop-active');
  });
  it('ignores unknown catalog payloads and disables placement during saves', () => {
    const { canvas, onFurnitureDrop } = setup(true);
    drop(canvas, 'sofa-three');
    drop(canvas, 'unknown');
    expect(onFurnitureDrop).not.toHaveBeenCalled();
  });
  it('ignores an unknown payload even when editing is enabled', () => {
    const { canvas, onFurnitureDrop } = setup();
    drop(canvas, 'unknown');
    expect(onFurnitureDrop).not.toHaveBeenCalled();
  });
  it('moves, rotates and deletes selected furniture with scoped keyboard controls', () => {
    const { canvas, item, onEdit } = setup();
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });
    expect(onEdit).toHaveBeenLastCalledWith({
      type: 'put-furniture',
      item: { ...item, xM: 3.25 },
    });
    fireEvent.keyDown(canvas, { key: 'r' });
    expect(onEdit).toHaveBeenLastCalledWith({
      type: 'put-furniture',
      item: { ...item, rotationDeg: 90 },
    });
    fireEvent.keyDown(canvas, { key: 'Delete' });
    expect(onEdit).toHaveBeenLastCalledWith({
      type: 'delete-furniture',
      id: item.id,
    });
  });
  it('does not dispatch keyboard edits while saving', () => {
    const { canvas, onEdit } = setup(true);
    fireEvent.keyDown(canvas, { key: 'ArrowRight' });
    fireEvent.keyDown(canvas, { key: 'Delete' });
    expect(onEdit).not.toHaveBeenCalled();
  });
});
