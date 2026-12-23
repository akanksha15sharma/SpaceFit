import {
  processWalkingRequest,
  walkingTransfers,
} from '@/lib/walking/protocol';
import type { WalkingRequest, WalkingResponse } from '@/lib/walking/types';
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WalkingRequest>) => void) | null;
  postMessage: (message: WalkingResponse, transfer: ArrayBuffer[]) => void;
};
scope.onmessage = (event) => {
  const response = processWalkingRequest(event.data);
  scope.postMessage(response, walkingTransfers(response));
};
