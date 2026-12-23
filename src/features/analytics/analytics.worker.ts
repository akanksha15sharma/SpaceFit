import type { Room } from '@/features/projects/model';
import { emptyPlan } from '@/lib/floor-plan';
import { spaceSummary } from '@/lib/space-analytics';
import { analyseWalking } from '@/lib/walking/engine';
import { defaultWalkingOptions } from '@/lib/walking/types';
const scope = globalThis as unknown as {
  onmessage:
    | ((
        event: MessageEvent<{ room: Room; saved: Room; widthM: number }>,
      ) => void)
    | null;
  postMessage: (value: unknown) => void;
};
scope.onmessage = ({ data }) => {
  try {
    const calculate = (room: Room) => {
      const plan = room.layout ?? emptyPlan();
      return spaceSummary(
        room,
        plan,
        analyseWalking(room, plan, {
          ...defaultWalkingOptions,
          cellSizeM: 0.1,
          widthM: data.widthM,
        }),
      );
    };
    scope.postMessage({
      current: calculate(data.room),
      saved: calculate(data.saved),
    });
  } catch (error) {
    scope.postMessage({
      error: error instanceof Error ? error.message : 'Analysis failed.',
    });
  }
};
