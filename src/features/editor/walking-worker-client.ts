import type {
  WalkingRequest,
  WalkingResponse,
  WalkingResult,
} from '@/lib/walking/types';
export interface AnalysisWorker {
  postMessage: (request: WalkingRequest) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<WalkingResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
}
const makeWorker = (): AnalysisWorker =>
  new Worker(new URL('./walking.worker.ts', import.meta.url), {
    type: 'module',
  });
/** One cancellable job per worker. Termination also stops synchronous calculations already in flight. */
export function startWalkingJob(
  request: WalkingRequest,
  onResult: (result: WalkingResult) => void,
  onError: (message: string) => void,
  factory: () => AnalysisWorker = makeWorker,
): () => void {
  let active = true;
  let worker: AnalysisWorker;
  try {
    worker = factory();
  } catch {
    onError(
      'Web Workers could not start. Walking analysis requires worker support; room editing is still available.',
    );
    return () => {};
  }
  const stop = () => {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    worker.terminate();
  };
  const fail = (message: string) => {
    if (!active) return;
    stop();
    onError(message);
  };
  const timer = setTimeout(
    () =>
      fail('Walking analysis timed out. Try a coarser grid or a simpler room.'),
    30000,
  );
  worker.onmessage = (event) => {
    if (!active || event.data.id !== request.id) return;
    if (event.data.type === 'error') {
      fail(event.data.error);
      return;
    }
    stop();
    onResult(event.data.result);
  };
  worker.onerror = () =>
    fail(
      'The walking worker failed. Retry analysis; your saved room is unchanged.',
    );
  worker.onmessageerror = () =>
    fail('The walking result could not be read. Retry analysis.');
  try {
    worker.postMessage(request);
  } catch {
    fail('Could not send this room to the walking worker. Retry analysis.');
  }
  return stop;
}
