import { analyseWalking } from './engine';
import type { WalkingRequest, WalkingResponse } from './types';
export function processWalkingRequest(
  request: WalkingRequest,
): WalkingResponse {
  try {
    if (request.type !== 'analyse' || !Number.isInteger(request.id))
      throw new Error('Invalid walking analysis request.');
    return {
      type: 'result',
      id: request.id,
      result: analyseWalking(request.room, request.plan, request.options),
    };
  } catch (error) {
    return {
      type: 'error',
      id: request.id,
      error:
        error instanceof Error ? error.message : 'Walking analysis failed.',
    };
  }
}
export function walkingTransfers(response: WalkingResponse): ArrayBuffer[] {
  return response.type === 'result'
    ? ([
        response.result.states.buffer,
        response.result.clearanceM.buffer,
        response.result.narrow.buffer,
        response.result.path.buffer,
      ] as ArrayBuffer[])
    : [];
}
