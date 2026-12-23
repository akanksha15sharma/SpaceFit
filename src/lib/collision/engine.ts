import {
  distance,
  getWalls,
  pointAt,
  wallSegments,
  type Dimensions,
  type FloorPlan,
  type Opening,
  type Point,
  type Wall,
} from '../floor-plan';
import { furnitureCorners } from '../furniture';
import {
  boundsNear,
  closestOnSegment,
  EPSILON,
  preparePolygon,
  preparedSAT,
  segmentRectangle,
  separatedGap,
  type Polygon,
  type PreparedPolygon,
} from './geometry';
export interface EntityRef {
  kind: 'furniture' | 'wall' | 'opening';
  id: string;
}
export type ConflictKind =
  | 'furniture-overlap'
  | 'furniture-wall'
  | 'wall-crossing'
  | 'door-blocked'
  | 'clearance';
export interface Conflict {
  id: string;
  kind: ConflictKind;
  severity: 'error' | 'warning';
  entities: [EntityRef, EntityRef];
  translation?: Point;
  depthM?: number;
  gapM?: number;
  requiredM?: number;
  closest?: [Point, Point];
  zones?: Polygon[];
  doorArea?: 'swing' | 'approach';
}
export interface CollisionOptions {
  clearanceM: number;
  doorApproachM: number;
}
export const defaultCollisionOptions: CollisionOptions = {
  clearanceM: 0.6,
  doorApproachM: 0.3,
};
interface Collider {
  ref: EntityRef;
  shape: PreparedPolygon;
}
function conflictId(kind: ConflictKind, a: EntityRef, b: EntityRef) {
  return `${kind}:${[`${a.kind}/${a.id}`, `${b.kind}/${b.id}`].sort().join('|')}`;
}
export function doorZones(
  wall: Wall,
  door: Opening,
  approachM: number,
): { swing: Point[]; approach: Point[] } {
  const length = distance(wall.start, wall.end),
    u = {
      x: (wall.end.x - wall.start.x) / length,
      y: (wall.end.y - wall.start.y) / length,
    },
    v = { x: -u.y, y: u.x };
  const start = pointAt(wall, door.offsetM);
  const world = (x: number, y: number): Point => ({
    x: start.x + u.x * x + v.x * y,
    y: start.y + u.y * x + v.y * y,
  });
  const hinge = door.hinge === 'start' ? 0 : door.widthM;
  const first = door.hinge === 'start' ? 0 : Math.PI / 2,
    last = door.hinge === 'start' ? Math.PI / 2 : Math.PI;
  // Tangent intersections form a conservative convex approximation of the swept quarter-disc.
  const steps = 32,
    delta = (last - first) / steps,
    radius = door.widthM / Math.cos(delta / 2);
  const swing: Point[] = [
    world(hinge, 0),
    world(hinge + door.widthM * Math.cos(first), door.widthM * Math.sin(first)),
  ];
  for (let i = 0; i < steps; i++) {
    const angle = first + (i + 0.5) * delta;
    swing.push(
      world(hinge + radius * Math.cos(angle), radius * Math.sin(angle)),
    );
  }
  swing.push(
    world(hinge + door.widthM * Math.cos(last), door.widthM * Math.sin(last)),
  );
  const reach = wall.thicknessM / 2 + approachM;
  return {
    swing,
    approach: [
      world(0, -reach),
      world(door.widthM, -reach),
      world(door.widthM, reach),
      world(0, reach),
    ],
  };
}
function pointOnWall(p: Point, wall: Wall) {
  const closest = closestOnSegment(p, wall.start, wall.end);
  return distance(p, closest) <= EPSILON;
}
function intentionalJoint(a: Wall, b: Wall) {
  const ux = a.end.x - a.start.x,
    uy = a.end.y - a.start.y,
    vx = b.end.x - b.start.x,
    vy = b.end.y - b.start.y;
  const parallel =
    Math.abs(ux * vy - uy * vx) <=
    EPSILON * distance(a.start, a.end) * distance(b.start, b.end);
  // Parallel duplicate/overlapping walls are never excused as endpoint joints.
  if (parallel) return false;
  return (
    pointOnWall(a.start, b) ||
    pointOnWall(a.end, b) ||
    pointOnWall(b.start, a) ||
    pointOnWall(b.end, a)
  );
}
/** Derived planning diagnostics. Does not mutate documents or reject/save edits. */
export function detectConflicts(
  room: Dimensions,
  plan: FloorPlan,
  options: CollisionOptions = defaultCollisionOptions,
): Conflict[] {
  if (
    !Number.isFinite(options.clearanceM) ||
    options.clearanceM < 0 ||
    options.clearanceM > 2 ||
    !Number.isFinite(options.doorApproachM) ||
    options.doorApproachM < 0 ||
    options.doorApproachM > 2
  )
    throw new Error('Collision distances must be between 0 and 2 m.');
  const conflicts: Conflict[] = [];
  const seen = new Set<string>();
  function add(conflict: Omit<Conflict, 'id'>) {
    const id = conflictId(conflict.kind, ...conflict.entities);
    if (seen.has(id)) return;
    seen.add(id);
    conflicts.push({ ...conflict, id });
  }
  const furniture = [...(plan.furniture ?? [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((item) => ({
      item,
      ref: { kind: 'furniture' as const, id: item.id },
      shape: preparePolygon(furnitureCorners(item)),
    }));
  const solids = furniture.filter(({ item }) => item.kind !== 'rug');
  for (let i = 0; i < solids.length; i++)
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i]!,
        b = solids[j]!;
      if (!boundsNear(a.shape.bounds, b.shape.bounds, options.clearanceM))
        continue;
      const hit = preparedSAT(a.shape, b.shape);
      if (hit)
        add({
          kind: 'furniture-overlap',
          severity: 'error',
          entities: [a.ref, b.ref],
          translation: hit.translation,
          depthM: hit.depthM,
        });
      else if (options.clearanceM > 0) {
        const gap = separatedGap(a.shape.vertices, b.shape.vertices);
        if (gap.distanceM < options.clearanceM - EPSILON)
          add({
            kind: 'clearance',
            severity: 'warning',
            entities: [a.ref, b.ref],
            gapM: gap.distanceM,
            requiredM: options.clearanceM,
            closest: [gap.onA, gap.onB],
          });
      }
    }
  const walls = getWalls(room, plan).sort((a, b) => a.id.localeCompare(b.id));
  // Windows leave a wall at floor level; only doors create passable holes.
  const wallBodies = walls.map((wall) => ({
    wall,
    bodies: wallSegments(
      wall,
      plan.openings.filter((opening) => opening.kind === 'door'),
    )
      .filter(([a, b]) => distance(a, b) > EPSILON)
      .map(([a, b]) => ({
        ref: { kind: 'wall' as const, id: wall.id },
        shape: preparePolygon(segmentRectangle(a, b, wall.thicknessM)),
      })),
  }));
  const bodies: Collider[] = wallBodies.flatMap((wall) => wall.bodies);
  for (const item of furniture)
    for (const wall of wallBodies) {
      let deepest: ReturnType<typeof preparedSAT> = null;
      for (const body of wall.bodies) {
        const hit = preparedSAT(item.shape, body.shape);
        if (hit && (!deepest || hit.depthM > deepest.depthM)) deepest = hit;
      }
      if (deepest)
        add({
          kind: 'furniture-wall',
          severity: 'error',
          entities: [item.ref, { kind: 'wall', id: wall.wall.id }],
          translation: deepest.translation,
          depthM: deepest.depthM,
        });
    }
  for (let i = 0; i < wallBodies.length; i++)
    for (let j = i + 1; j < wallBodies.length; j++) {
      const a = wallBodies[i]!,
        b = wallBodies[j]!;
      if (intentionalJoint(a.wall, b.wall)) continue;
      if (
        a.bodies.some((first) =>
          b.bodies.some((second) => preparedSAT(first.shape, second.shape)),
        )
      )
        add({
          kind: 'wall-crossing',
          severity: 'warning',
          entities: [
            { kind: 'wall', id: a.wall.id },
            { kind: 'wall', id: b.wall.id },
          ],
        });
    }
  for (const door of [...plan.openings]
    .filter((o) => o.kind === 'door')
    .sort((a, b) => a.id.localeCompare(b.id))) {
    const wall = walls.find((w) => w.id === door.wallId);
    if (!wall) continue;
    const zones = doorZones(wall, door, options.doorApproachM);
    const swing = preparePolygon(zones.swing),
      approach = preparePolygon(zones.approach);
    const blockers: Collider[] = [
      ...solids,
      ...bodies.filter((body) => body.ref.id !== wall.id),
    ];
    for (const blocker of blockers) {
      const swingHit = preparedSAT(blocker.shape, swing),
        approachHit = preparedSAT(blocker.shape, approach);
      if (swingHit || approachHit) {
        const hit = swingHit ?? approachHit!;
        add({
          kind: 'door-blocked',
          severity: 'error',
          entities: [{ kind: 'opening', id: door.id }, blocker.ref],
          translation: hit.translation,
          depthM: hit.depthM,
          zones: [zones.swing, zones.approach],
          doorArea: swingHit ? 'swing' : 'approach',
        });
      }
    }
  }
  return conflicts.sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1) ||
      a.kind.localeCompare(b.kind) ||
      a.id.localeCompare(b.id),
  );
}
