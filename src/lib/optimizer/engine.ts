import { assertPlan, type Dimensions, type FloorPlan } from '../floor-plan';
import { positionFurniture, type FurnitureItem } from '../furniture';
import { detectConflicts } from '../collision/engine';
import { analyseWalking } from '../walking/engine';
import { defaultWalkingOptions, type WalkingOptions } from '../walking/types';
export interface OptimizerOptions {
  seed: number;
  iterations: number;
  alternatives: number;
  walking: WalkingOptions;
  weights: { collisions: number; space: number; access: number };
}
export const defaultOptimizerOptions: OptimizerOptions = {
  seed: 42,
  iterations: 60,
  alternatives: 3,
  walking: { ...defaultWalkingOptions, cellSizeM: 0.15 },
  weights: { collisions: 0.5, space: 0.2, access: 0.3 },
};
export interface LayoutScore {
  total: number;
  collisions: number;
  space: number;
  access: number;
  hardConflicts: number;
  reachableAreaM2: number;
  qualifiedAreaM2: number;
}
export interface LayoutCandidate {
  id: string;
  furniture: FurnitureItem[];
  score: LayoutScore;
}
export interface OptimizationResult {
  baseline: LayoutCandidate;
  layouts: LayoutCandidate[];
  evaluations: number;
}
export function scoreLayout(
  room: Dimensions,
  plan: FloorPlan,
  options: OptimizerOptions,
): LayoutScore {
  const conflicts = detectConflicts(room, plan),
    walking = analyseWalking(room, plan, options.walking),
    hardConflicts = conflicts.filter((c) => c.severity === 'error').length;
  const collisions =
      1 /
      (1 +
        hardConflicts +
        conflicts.filter((c) => c.severity === 'warning').length * 0.1),
    area = room.widthM * room.lengthM;
  const space = Math.min(1, walking.walkableAreaM2 / area),
    access =
      walking.reachableAreaM2 === null
        ? 0
        : Math.min(
            1,
            walking.reachableAreaM2 / Math.max(walking.walkableAreaM2, 1e-9),
          );
  const sum =
    options.weights.collisions + options.weights.space + options.weights.access;
  return {
    total:
      (100 *
        (options.weights.collisions * collisions +
          options.weights.space * space +
          options.weights.access * access)) /
      sum,
    collisions,
    space,
    access,
    hardConflicts,
    reachableAreaM2: walking.reachableAreaM2 ?? 0,
    qualifiedAreaM2: walking.walkableAreaM2,
  };
}
const signature = (items: FurnitureItem[]) =>
  JSON.stringify(
    [...items]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((i) => [
        i.id,
        Math.round(i.xM * 20),
        Math.round(i.yM * 20),
        Math.round(i.rotationDeg / 5),
      ]),
  );
export function validateAlternative(
  original: FloorPlan,
  items: FurnitureItem[],
) {
  if (
    items.length !== (original.furniture ?? []).length ||
    new Set(items.map((i) => i.id)).size !== items.length
  )
    throw new Error('Layout furniture identities changed.');
  for (const old of original.furniture ?? []) {
    const next = items.find((i) => i.id === old.id);
    if (!next) throw new Error('Missing furniture.');
    const { xM: _x, yM: _y, rotationDeg: _r, ...properties } = old;
    void _x;
    void _y;
    void _r;
    const { xM: _a, yM: _b, rotationDeg: _c, ...other } = next;
    void _a;
    void _b;
    void _c;
    if (JSON.stringify(properties) !== JSON.stringify(other))
      throw new Error('Optimizer changed furniture properties.');
    if (old.locked && JSON.stringify(old) !== JSON.stringify(next))
      throw new Error('Locked furniture moved.');
  }
}
export function optimizeLayout(
  room: Dimensions,
  plan: FloorPlan,
  options: OptimizerOptions = defaultOptimizerOptions,
): OptimizationResult {
  assertPlan(room, plan);
  if (
    !Number.isInteger(options.seed) ||
    !Number.isInteger(options.iterations) ||
    options.iterations < 1 ||
    options.iterations > 150 ||
    !Number.isInteger(options.alternatives) ||
    options.alternatives < 1 ||
    options.alternatives > 5 ||
    Object.values(options.weights).some((w) => !Number.isFinite(w) || w < 0) ||
    Object.values(options.weights).reduce((a, b) => a + b, 0) <= 0
  )
    throw new Error('Invalid optimization settings.');
  if ((plan.furniture ?? []).length > 40)
    throw new Error(
      'Optimization currently supports up to 40 pieces per room.',
    );
  let state = options.seed >>> 0;
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const baseline: LayoutCandidate = {
    id: 'original',
    furniture: structuredClone(plan.furniture ?? []),
    score: scoreLayout(room, plan, options),
  };
  let best = baseline;
  const pool = new Map<string, LayoutCandidate>();
  const seen = new Set([signature(baseline.furniture)]);
  let evaluations = 1;
  const movable = baseline.furniture.filter((item) => !item.locked);
  if (!movable.length) return { baseline, layouts: [], evaluations };
  for (let step = 0; step < options.iterations; step++) {
    const source = step % 12 === 0 ? baseline : best;
    const items = structuredClone(source.furniture);
    const target = movable[Math.floor(random() * movable.length)]!;
    const index = items.findIndex((item) => item.id === target.id);
    const item = items[index]!;
    const global = step % 4 === 0,
      angle = random() < 0.3 ? Math.floor(random() * 4) * 90 : item.rotationDeg;
    const conflict =
      step % 3 === 0
        ? detectConflicts(room, { ...plan, furniture: source.furniture }).find(
            (c) =>
              (c.kind === 'furniture-overlap' || c.kind === 'furniture-wall') &&
              c.entities.some(
                (e) => e.kind === 'furniture' && e.id === item.id,
              ) &&
              c.translation,
          )
        : undefined;
    const vector = conflict?.translation;
    const sign = conflict?.entities[0].id === item.id ? 1 : -1;
    const destination = vector
      ? {
          x: item.xM + sign * vector.x * 1.15,
          y: item.yM + sign * vector.y * 1.15,
        }
      : {
          x: global ? random() * room.widthM : item.xM + (random() - 0.5) * 1.5,
          y: global
            ? random() * room.lengthM
            : item.yM + (random() - 0.5) * 1.5,
        };
    try {
      items[index] = positionFurniture(
        { ...item, rotationDeg: vector ? item.rotationDeg : angle },
        destination,
        room,
        0.1,
      );
      validateAlternative(plan, items);
      const candidatePlan = { ...plan, furniture: items };
      assertPlan(room, candidatePlan);
      const key = signature(items);
      if (seen.has(key)) continue;
      seen.add(key);
      const candidate = {
        id: `layout-${step}`,
        furniture: items,
        score: scoreLayout(room, candidatePlan, options),
      };
      evaluations++;
      // Never trade an extra hard conflict for more free space.
      if (candidate.score.hardConflicts > baseline.score.hardConflicts)
        continue;
      if (candidate.score.total > baseline.score.total + 1e-6)
        pool.set(key, candidate);
      if (
        candidate.score.hardConflicts < best.score.hardConflicts ||
        (candidate.score.hardConflicts === best.score.hardConflicts &&
          candidate.score.total > best.score.total)
      )
        best = candidate;
    } catch (error) {
      if (error instanceof Error && /too large|footprint/.test(error.message))
        continue;
      throw error;
    }
  }
  const ranked = [...pool.values()].sort(
    (a, b) => b.score.total - a.score.total || a.id.localeCompare(b.id),
  );
  const layouts: LayoutCandidate[] = [];
  for (const candidate of ranked) {
    if (
      layouts.every((existing) =>
        candidate.furniture.some((item) => {
          const other = existing.furniture.find((i) => i.id === item.id)!;
          return (
            Math.hypot(item.xM - other.xM, item.yM - other.yM) > 0.3 ||
            item.rotationDeg !== other.rotationDeg
          );
        }),
      )
    )
      layouts.push(candidate);
    if (layouts.length === options.alternatives) break;
  }
  return { baseline, layouts, evaluations };
}
