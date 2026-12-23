import type { Dimensions, FloorPlan } from './floor-plan';
import type { WalkingResult } from './walking/types';
/** Bounded centre-sampled union of rotated footprints; rugs do not occupy walking floor. */
export function occupiedArea(room: Dimensions, plan: FloorPlan): number {
  const cell = Math.max(0.05, Math.sqrt((room.widthM * room.lengthM) / 20000));
  const cols = Math.ceil(room.widthM / cell),
    rows = Math.ceil(room.lengthM / cell);
  const dx = room.widthM / cols,
    dy = room.lengthM / rows;
  const items = (plan.furniture ?? [])
    .filter((i) => i.kind !== 'rug')
    .map((i) => ({
      ...i,
      cos: Math.cos((i.rotationDeg * Math.PI) / 180),
      sin: Math.sin((i.rotationDeg * Math.PI) / 180),
    }));
  let count = 0;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const px = (x + 0.5) * dx,
        py = (y + 0.5) * dy;
      if (
        items.some((i) => {
          const rx = px - i.xM,
            ry = py - i.yM;
          return (
            Math.abs(rx * i.cos + ry * i.sin) <= i.widthM / 2 &&
            Math.abs(-rx * i.sin + ry * i.cos) <= i.depthM / 2
          );
        })
      )
        count++;
    }
  return count * dx * dy;
}
export function spaceSummary(
  room: Dimensions,
  plan: FloorPlan,
  walking: Pick<WalkingResult, 'walkableAreaM2' | 'reachableAreaM2'>,
) {
  const areaM2 = room.widthM * room.lengthM;
  const occupiedM2 = occupiedArea(room, plan);
  return {
    areaM2,
    occupiedM2,
    occupancyPct: (100 * occupiedM2) / areaM2,
    usablePct: (100 * walking.walkableAreaM2) / areaM2,
    accessibility:
      walking.reachableAreaM2 === null
        ? null
        : walking.walkableAreaM2 > 0
          ? (100 * walking.reachableAreaM2) / walking.walkableAreaM2
          : 0,
  };
}
export type SpaceSummary = ReturnType<typeof spaceSummary>;
