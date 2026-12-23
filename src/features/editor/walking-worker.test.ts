import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyPlan } from '@/lib/floor-plan';
import {
  defaultWalkingOptions,
  type WalkingRequest,
  type WalkingResponse,
} from '@/lib/walking/types';
import {
  processWalkingRequest,
  walkingTransfers,
} from '@/lib/walking/protocol';
import { startWalkingJob, type AnalysisWorker } from './walking-worker-client';
const request: WalkingRequest = {
  type: 'analyse',
  id: 7,
  room: { widthM: 4, lengthM: 3 },
  plan: emptyPlan(),
  options: { ...defaultWalkingOptions, cellSizeM: 0.1 },
};
function fakeWorker(): AnalysisWorker {
  return {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  };
}
afterEach(() => {
  vi.useRealTimers();
});
describe('worker protocol', () => {
  it('executes the analysis handler and exposes transferable buffers', () => {
    const response = processWalkingRequest(request);
    expect(response.type).toBe('result');
    expect(response.id).toBe(7);
    if (response.type !== 'result') throw new Error('Expected analysis');
    expect(response.result.reachableAreaM2).toBeGreaterThan(0);
    expect(walkingTransfers(response)).toHaveLength(4);
    const cloned = structuredClone(response, {
      transfer: walkingTransfers(response),
    });
    expect(response.result.states.byteLength).toBe(0);
    expect(cloned.result.states.length).toBe(1200);
    expect(ArrayBuffer.isView(cloned.result.states)).toBe(true);
    expect(Object.prototype.toString.call(cloned.result.states)).toBe(
      '[object Uint8Array]',
    );
    expect([...cloned.result.states].some((state) => state === 3)).toBe(true);
  });
  it('returns serializable errors for invalid inputs', () => {
    const response = processWalkingRequest({
      ...request,
      options: { ...request.options, widthM: 0 },
    });
    expect(response.type).toBe('error');
    expect(walkingTransfers(response)).toEqual([]);
  });
});
describe('worker lifecycle', () => {
  it('posts the job, ignores a stale ID and terminates on a matching result', () => {
    const worker = fakeWorker(),
      onResult = vi.fn(),
      onError = vi.fn();
    const cancel = startWalkingJob(request, onResult, onError, () => worker);
    const response = processWalkingRequest(request);
    worker.onmessage?.({
      data: { ...response, id: 6 },
    } as MessageEvent<WalkingResponse>);
    expect(onResult).not.toHaveBeenCalled();
    worker.onmessage?.({ data: response } as MessageEvent<WalkingResponse>);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(worker.postMessage).toHaveBeenCalledWith(request);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    cancel();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });
  it('cancels in-flight CPU work and suppresses late responses', () => {
    const worker = fakeWorker(),
      onResult = vi.fn();
    const cancel = startWalkingJob(request, onResult, vi.fn(), () => worker);
    cancel();
    worker.onmessage?.({
      data: processWalkingRequest(request),
    } as MessageEvent<WalkingResponse>);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(onResult).not.toHaveBeenCalled();
  });
  it('reports worker startup, runtime, message and timeout failures', () => {
    const startup = vi.fn();
    startWalkingJob(request, vi.fn(), startup, () => {
      throw new Error('No worker');
    });
    expect(startup).toHaveBeenCalledWith(
      expect.stringContaining('worker support'),
    );
    for (const event of ['onerror', 'onmessageerror'] as const) {
      const worker = fakeWorker(),
        onError = vi.fn();
      startWalkingJob(request, vi.fn(), onError, () => worker);
      if (event === 'onerror') worker.onerror?.({} as ErrorEvent);
      else worker.onmessageerror?.({} as MessageEvent);
      expect(onError).toHaveBeenCalled();
      expect(worker.terminate).toHaveBeenCalled();
    }
    vi.useFakeTimers();
    const worker = fakeWorker(),
      onError = vi.fn();
    startWalkingJob(request, vi.fn(), onError, () => worker);
    vi.advanceTimersByTime(30000);
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('timed out'));
    expect(worker.terminate).toHaveBeenCalled();
  });
  it('surfaces a typed worker error rather than running a main-thread fallback', () => {
    const worker = fakeWorker(),
      onError = vi.fn();
    startWalkingJob(request, vi.fn(), onError, () => worker);
    worker.onmessage?.({
      data: { id: 7, type: 'error', error: 'Invalid room' },
    } as MessageEvent<WalkingResponse>);
    expect(onError).toHaveBeenCalledWith('Invalid room');
  });
});
