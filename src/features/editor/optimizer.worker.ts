import { optimizeLayout, type OptimizerOptions } from '@/lib/optimizer/engine';
import type { Dimensions, FloorPlan } from '@/lib/floor-plan';
const scope = globalThis as unknown as {
  onmessage:
    | ((
        event: MessageEvent<{
          id: number;
          room: Dimensions;
          plan: FloorPlan;
          options: OptimizerOptions;
        }>,
      ) => void)
    | null;
  postMessage: (value: unknown) => void;
};
scope.onmessage = (event) => {
  const { id, room, plan, options } = event.data;
  try {
    scope.postMessage({ id, result: optimizeLayout(room, plan, options) });
  } catch (error) {
    scope.postMessage({
      id,
      error: error instanceof Error ? error.message : 'Optimization failed.',
    });
  }
};
