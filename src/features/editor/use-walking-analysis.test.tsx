import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRoom } from '@/features/projects/model';
import {
  defaultWalkingOptions,
  type WalkingRequest,
  type WalkingResult,
} from '@/lib/walking/types';
import { processWalkingRequest } from '@/lib/walking/protocol';
import { startWalkingJob } from './walking-worker-client';
import { useWalkingAnalysis } from './use-walking-analysis';
vi.mock('./walking-worker-client', () => ({ startWalkingJob: vi.fn() }));
const room = makeRoom('Room', 'custom', 4, 3, 'm');
let jobs: {
  request: WalkingRequest;
  success: (result: WalkingResult) => void;
  failure: (error: string) => void;
  cancel: ReturnType<typeof vi.fn>;
}[];
beforeEach(() => {
  vi.useFakeTimers();
  jobs = [];
  vi.mocked(startWalkingJob).mockImplementation((request, success, failure) => {
    const cancel = vi.fn();
    jobs.push({ request, success, failure, cancel });
    return cancel;
  });
});
afterEach(() => {
  vi.useRealTimers();
});
function complete(index: number) {
  const job = jobs[index]!,
    response = processWalkingRequest(job.request);
  if (response.type !== 'result') throw new Error(response.error);
  act(() => job.success(response.result));
}
describe('asynchronous walking analysis', () => {
  it('does not start a worker until analysis is enabled and debounces changes', () => {
    const { rerender, result } = renderHook(
      ({ enabled, options }) => useWalkingAnalysis(room, options, enabled, 0),
      { initialProps: { enabled: false, options: defaultWalkingOptions } },
    );
    act(() => vi.advanceTimersByTime(200));
    expect(jobs).toHaveLength(0);
    rerender({ enabled: true, options: defaultWalkingOptions });
    expect(result.current.status).toBe('pending');
    act(() => vi.advanceTimersByTime(100));
    rerender({
      enabled: true,
      options: { ...defaultWalkingOptions, widthM: 0.9 },
    });
    act(() => vi.advanceTimersByTime(149));
    expect(jobs).toHaveLength(0);
    act(() => vi.advanceTimersByTime(1));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.request.options.widthM).toBe(0.9);
  });
  it('hides stale geometry immediately and discards late old results', () => {
    const { result, rerender } = renderHook(
      ({ options }) => useWalkingAnalysis(room, options, true, 0),
      { initialProps: { options: defaultWalkingOptions } },
    );
    act(() => vi.advanceTimersByTime(150));
    complete(0);
    expect(result.current.status).toBe('ready');
    rerender({ options: { ...defaultWalkingOptions, widthM: 0.9 } });
    expect(result.current.result).toBeNull();
    expect(jobs[0]!.cancel).toHaveBeenCalled();
    complete(0);
    expect(result.current.status).toBe('pending');
    act(() => vi.advanceTimersByTime(150));
    complete(1);
    expect(result.current.status).toBe('ready');
  });
  it('reports errors, retries and cancels on unmount', () => {
    const { result, rerender, unmount } = renderHook(
      ({ retry }) =>
        useWalkingAnalysis(room, defaultWalkingOptions, true, retry),
      { initialProps: { retry: 0 } },
    );
    act(() => vi.advanceTimersByTime(150));
    act(() => jobs[0]!.failure('Worker failed'));
    expect(result.current.status).toBe('error');
    rerender({ retry: 1 });
    expect(result.current.result).toBeNull();
    act(() => vi.advanceTimersByTime(150));
    expect(jobs).toHaveLength(2);
    unmount();
    expect(jobs[1]!.cancel).toHaveBeenCalled();
  });
});
