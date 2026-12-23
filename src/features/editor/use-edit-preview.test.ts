import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditCommand } from '@/lib/floor-plan';
import { useEditPreview } from './use-edit-preview';
let callbacks: Map<number, FrameRequestCallback>;
beforeEach(() => {
  callbacks = new Map();
  let id = 0;
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      callbacks.set(++id, callback);
      return id;
    }),
  );
  vi.stubGlobal(
    'cancelAnimationFrame',
    vi.fn((frame: number) => {
      callbacks.delete(frame);
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const first: EditCommand = { type: 'resize', widthM: 5, lengthM: 4 },
  last: EditCommand = { type: 'resize', widthM: 6, lengthM: 4 };
function flush() {
  const pending = [...callbacks.values()];
  callbacks.clear();
  for (const callback of pending) callback(16);
}
describe('animation-frame edit previews', () => {
  it('coalesces pointer events and publishes only the last candidate', () => {
    const { result } = renderHook(() => useEditPreview());
    act(() => {
      result.current.preview(first);
      result.current.preview(last);
    });
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    expect(result.current.command).toBeNull();
    act(flush);
    expect(result.current.command).toEqual(last);
  });
  it('cancels queued work when the edit commits and clears a rendered preview', () => {
    const { result } = renderHook(() => useEditPreview());
    act(() => result.current.preview(first));
    act(() => result.current.preview(null));
    expect(callbacks.size).toBe(0);
    act(flush);
    expect(result.current.command).toBeNull();
    act(() => result.current.preview(last));
    act(flush);
    expect(result.current.command).toEqual(last);
    act(() => result.current.preview(null));
    expect(result.current.command).toBeNull();
  });
  it('cancels a pending frame on unmount', () => {
    const { result, unmount } = renderHook(() => useEditPreview());
    act(() => result.current.preview(first));
    unmount();
    expect(callbacks.size).toBe(0);
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });
});
