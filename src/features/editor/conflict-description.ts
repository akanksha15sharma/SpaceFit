import {
  formatLength,
  fromMeters,
  type Room,
  type Unit,
} from '@/features/projects/model';
import { getWalls, type FloorPlan } from '@/lib/floor-plan';
import type { Conflict, EntityRef } from '@/lib/collision/engine';
export function entityName(
  ref: EntityRef,
  room: Room,
  plan: FloorPlan,
): string {
  if (ref.kind === 'furniture')
    return (
      (plan.furniture ?? []).find((item) => item.id === ref.id)?.name ??
      'Furniture'
    );
  if (ref.kind === 'wall') {
    const index = getWalls(room, plan).findIndex((wall) => wall.id === ref.id);
    return index < 4 ? `${ref.id} wall` : `Partition ${index - 3}`;
  }
  const opening = plan.openings.find((item) => item.id === ref.id);
  return `${opening?.kind === 'window' ? 'Window' : 'Door'} ${plan.openings.findIndex((item) => item.id === ref.id) + 1}`;
}
const labels: Record<Conflict['kind'], string> = {
  'furniture-overlap': 'Furniture overlap',
  'furniture-wall': 'Wall intersection',
  'wall-crossing': 'Intersecting walls',
  'door-blocked': 'Blocked door',
  clearance: 'Furniture clearance',
};
function separationHint(conflict: Conflict, unit: Unit): string {
  const vector = conflict.translation;
  if (!vector) return '';
  const parts: string[] = [];
  const rounded = (metres: number) =>
    `${(Math.ceil(fromMeters(Math.abs(metres), unit) * 100 - 1e-9) / 100).toFixed(2)} ${unit}`;
  if (Math.abs(vector.x) > 1e-7)
    parts.push(`${rounded(vector.x)} ${vector.x < 0 ? 'left' : 'right'}`);
  if (Math.abs(vector.y) > 1e-7)
    parts.push(`${rounded(vector.y)} ${vector.y < 0 ? 'up' : 'down'}`);
  return parts.length
    ? `Try moving it ${parts.join(' and ')} to separate these footprints, then recheck nearby objects.`
    : '';
}
export function conflictDescription(
  conflict: Conflict,
  room: Room,
  plan: FloorPlan,
  unit: Unit,
): { title: string; message: string; action: string } {
  const a = entityName(conflict.entities[0], room, plan),
    b = entityName(conflict.entities[1], room, plan);
  switch (conflict.kind) {
    case 'furniture-overlap':
      return {
        title: labels[conflict.kind],
        message: `“${a}” overlaps “${b}”.`,
        action: `Move or rotate “${a}”. ${separationHint(conflict, unit)}`,
      };
    case 'furniture-wall':
      return {
        title: labels[conflict.kind],
        message: `“${a}” intersects the solid part of ${b}.`,
        action: `Move “${a}” away from the wall. ${separationHint(conflict, unit)}`,
      };
    case 'wall-crossing':
      return {
        title: labels[conflict.kind],
        message: `${a} intersects ${b}.`,
        action:
          'Move an endpoint, remove a duplicate, or connect an intentional T-junction at an endpoint.',
      };
    case 'door-blocked':
      return {
        title: labels[conflict.kind],
        message: `${a}'s ${conflict.doorArea === 'swing' ? 'swing' : 'approach'} is obstructed by “${b}”.`,
        action:
          'Move the obstruction out of the shaded door zone, or change the opening offset or hinge. Recheck both the swing and approach.',
      };
    case 'clearance': {
      const gap = conflict.gapM ?? 0,
        target = conflict.requiredM ?? 0;
      const gapLabel = formatLength(gap, unit),
        targetLabel = formatLength(target, unit);
      const extra = (
        Math.ceil(fromMeters(target - gap, unit) * 100 - 1e-9) / 100
      ).toFixed(2);
      return {
        title: labels[conflict.kind],
        message:
          gapLabel === targetLabel
            ? `“${a}” and “${b}” are just below the ${targetLabel} gap target.`
            : `“${a}” and “${b}” have a ${gapLabel} gap; the target is ${targetLabel}.`,
        action: `Try adding ${extra} ${unit} to their edge-to-edge gap. Move or rotate one piece, then recheck.`,
      };
    }
  }
}
