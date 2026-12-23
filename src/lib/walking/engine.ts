import {
  assertPlan,
  distance,
  getWalls,
  pointAt,
  wallSegments,
  type Dimensions,
  type FloorPlan,
  type Point,
} from '../floor-plan';
import { furnitureCorners } from '../furniture';
import {
  closestOnSegment,
  EPSILON,
  preparePolygon,
  preparedSAT,
  segmentRectangle,
  type PreparedPolygon,
} from '../collision/geometry';
import { astar, compressRoute } from './astar';
import {
  cellPoint,
  connectedComponents,
  pointCell,
  squaredDistanceTransform,
  type Grid,
} from './grid';
import type {
  NarrowPassage,
  StartStatus,
  WalkingOptions,
  WalkingResult,
} from './types';
export const MAX_WALKING_CELLS = 60000;
export function walkingGrid(room: Dimensions, requested: number): Grid {
  if (!Number.isFinite(requested) || requested < 0.025 || requested > 0.5)
    throw new Error('Analysis grid size must be 0.025–0.5 m.');
  let cellSizeM = requested;
  while (
    Math.ceil(room.widthM / cellSizeM) * Math.ceil(room.lengthM / cellSizeM) >
    MAX_WALKING_CELLS
  )
    cellSizeM *= 2;
  return {
    cols: Math.ceil(room.widthM / cellSizeM),
    rows: Math.ceil(room.lengthM / cellSizeM),
    cellSizeM,
  };
}
function obstacles(room: Dimensions, plan: FloorPlan): PreparedPolygon[] {
  const polygons = (plan.furniture ?? [])
    .filter((item) => item.kind !== 'rug')
    .map((item) => furnitureCorners(item));
  for (const wall of getWalls(room, plan))
    for (const [a, b] of wallSegments(
      wall,
      plan.openings.filter((opening) => opening.kind === 'door'),
    ))
      if (distance(a, b) > EPSILON)
        polygons.push(segmentRectangle(a, b, wall.thicknessM));
  return polygons.map(preparePolygon);
}
export function rasterize(
  room: Dimensions,
  grid: Grid,
  solids: PreparedPolygon[],
): Uint8Array {
  const blocked = new Uint8Array(grid.cols * grid.rows),
    h = grid.cellSizeM;
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++)
      if (
        (x + 1) * h > room.widthM + EPSILON ||
        (y + 1) * h > room.lengthM + EPSILON
      )
        blocked[y * grid.cols + x] = 1;
  for (const solid of solids) {
    const minX = Math.max(0, Math.floor(solid.bounds.minX / h)),
      maxX = Math.min(grid.cols - 1, Math.floor(solid.bounds.maxX / h)),
      minY = Math.max(0, Math.floor(solid.bounds.minY / h)),
      maxY = Math.min(grid.rows - 1, Math.floor(solid.bounds.maxY / h));
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const index = y * grid.cols + x;
        if (blocked[index]) continue;
        const cell = preparePolygon([
          { x: x * h, y: y * h },
          { x: (x + 1) * h, y: y * h },
          { x: (x + 1) * h, y: (y + 1) * h },
          { x: x * h, y: (y + 1) * h },
        ]);
        if (preparedSAT(cell, solid)) blocked[index] = 1;
      }
  }
  return blocked;
}
function clearanceField(
  blocked: Uint8Array,
  grid: Grid,
): { capacity: Float32Array; centreRadius: Float32Array } {
  const cols = grid.cols + 2,
    rows = grid.rows + 2,
    padded = new Uint8Array(cols * rows);
  padded.fill(1);
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++)
      padded[(y + 1) * cols + x + 1] = blocked[y * grid.cols + x]!;
  const squared = squaredDistanceTransform(padded, cols, rows),
    capacity = new Float32Array(blocked.length),
    centreRadius = new Float32Array(blocked.length),
    halfDiagonal = grid.cellSizeM / Math.SQRT2;
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++) {
      const index = y * grid.cols + x;
      if (blocked[index]) continue;
      const radius = Math.max(
        0,
        Math.sqrt(squared[(y + 1) * cols + x + 1]!) * grid.cellSizeM -
          halfDiagonal,
      );
      centreRadius[index] = radius;
      capacity[index] = Math.max(0, 2 * (radius - halfDiagonal));
    }
  return { capacity, centreRadius };
}
function pointDistance(point: Point, shape: PreparedPolygon): number {
  let sign = 0,
    inside = true,
    nearest = Infinity;
  for (let i = 0; i < shape.vertices.length; i++) {
    const a = shape.vertices[i]!,
      b = shape.vertices[(i + 1) % shape.vertices.length]!;
    const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
    if (Math.abs(cross) > EPSILON) {
      const next = Math.sign(cross);
      if (sign && next !== sign) inside = false;
      sign = next;
    }
    const q = closestOnSegment(point, a, b);
    nearest = Math.min(nearest, distance(point, q));
  }
  return inside ? 0 : nearest;
}
function entryBlocked(
  a: Point,
  b: Point,
  width: number,
  solids: PreparedPolygon[],
): boolean {
  const strip = preparePolygon(segmentRectangle(a, b, width));
  return solids.some(
    (solid) =>
      preparedSAT(strip, solid) !== null ||
      pointDistance(a, solid) < width / 2 - EPSILON ||
      pointDistance(b, solid) < width / 2 - EPSILON,
  );
}
function resolveStart(
  room: Dimensions,
  plan: FloorPlan,
  options: WalkingOptions,
  grid: Grid,
  allowed: Uint8Array,
  solids: PreparedPolygon[],
  auto: number | null,
): { status: StartStatus; index: number | null; point: Point | null } {
  if (options.start.kind === 'auto')
    return auto === null
      ? { status: 'no-space', index: null, point: null }
      : { status: 'auto', index: auto, point: cellPoint(grid, auto) };
  let point: Point;
  if (options.start.kind === 'point') point = options.start.point;
  else {
    const source = options.start;
    const door = plan.openings.find(
        (opening) => opening.kind === 'door' && opening.id === source.id,
      ),
      wall = door
        ? getWalls(room, plan).find((wall) => wall.id === door.wallId)
        : undefined;
    if (!door || !wall)
      return { status: 'door-missing', index: null, point: null };
    const midpoint = pointAt(wall, door.offsetM + door.widthM / 2),
      length = distance(wall.start, wall.end),
      offset = options.widthM / 2 + wall.thicknessM / 2 + grid.cellSizeM;
    point = {
      x:
        midpoint.x -
        ((wall.end.y - wall.start.y) / length) * offset * source.side,
      y:
        midpoint.y +
        ((wall.end.x - wall.start.x) / length) * offset * source.side,
    };
    if (door.widthM + EPSILON < options.widthM)
      return { status: 'entry-too-narrow', index: null, point };
    if (entryBlocked(midpoint, point, options.widthM, solids))
      return { status: 'entry-blocked', index: null, point };
  }
  if (
    point.x < 0 ||
    point.y < 0 ||
    point.x >= room.widthM ||
    point.y >= room.lengthM
  )
    return { status: 'outside', index: null, point };
  const index = pointCell(grid, point);
  if (index === null || !allowed[index])
    return { status: 'blocked', index: null, point };
  return { status: 'valid', index, point: cellPoint(grid, index) };
}
function findNarrow(
  grid: Grid,
  free: Uint8Array,
  capacity: Float32Array,
  radius: Float32Array,
  width: number,
): { mask: Uint8Array; passages: NarrowPassage[] } {
  const ridge = new Uint8Array(free.length);
  const axes = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ] as const;
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < grid.cols && y < grid.rows ? y * grid.cols + x : -1;
  for (let index = 0; index < free.length; index++) {
    if (!free[index] || capacity[index]! + EPSILON >= width) continue;
    const x = index % grid.cols,
      y = Math.floor(index / grid.cols),
      r = radius[index]!;
    for (const [dx, dy] of axes) {
      const a = at(x + dx, y + dy),
        b = at(x - dx, y - dy);
      const ra = a < 0 ? 0 : radius[a]!,
        rb = b < 0 ? 0 : radius[b]!;
      if (
        ra > r + EPSILON ||
        rb > r + EPSILON ||
        Math.min(ra, rb) >= r - EPSILON
      )
        continue;
      // A passage must continue in both longitudinal directions. This rejects room-corner ridge tips.
      const steps = Math.ceil(
        (width + 3 * grid.cellSizeM) / (grid.cellSizeM * Math.hypot(dx, dy)),
      );
      let through = true;
      for (const direction of [-1, 1])
        for (let step = 1; step <= steps; step++) {
          const sample = at(
            x - dy * step * direction,
            y + dx * step * direction,
          );
          if (sample < 0 || !free[sample]) {
            through = false;
            break;
          }
        }
      if (through) {
        ridge[index] = 1;
        break;
      }
    }
  }
  // Ridge clustering permits diagonal adjacency; region flood-fill below uses the stricter path graph.
  const visited = new Uint8Array(free.length),
    passages: NarrowPassage[] = [];
  for (let seed = 0; seed < ridge.length; seed++) {
    if (!ridge[seed] || visited[seed]) continue;
    const queue = [seed];
    visited[seed] = 1;
    let best = seed;
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head]!,
        x = index % grid.cols,
        y = Math.floor(index / grid.cols);
      if (radius[index]! > radius[best]!) best = index;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const next = at(x + dx, y + dy);
          if (next >= 0 && ridge[next] && !visited[next]) {
            visited[next] = 1;
            queue.push(next);
          }
        }
    }
    if (queue.length >= 2)
      passages.push({
        id: `grid-${seed}`,
        kind: 'grid',
        point: cellPoint(grid, best),
        widthM: capacity[best]!,
        cellCount: queue.length,
      });
    else ridge[seed] = 0;
  }
  return {
    mask: ridge,
    passages: passages.sort((a, b) => a.widthM - b.widthM),
  };
}
export function analyseWalking(
  room: Dimensions,
  plan: FloorPlan,
  options: WalkingOptions,
): WalkingResult {
  const started = performance.now();
  assertPlan(room, plan);
  if (
    !Number.isFinite(options.widthM) ||
    options.widthM < 0.2 ||
    options.widthM > 2
  )
    throw new Error('Walking width must be 0.2–2 m.');
  if (!options.start || !['auto', 'point', 'door'].includes(options.start.kind))
    throw new Error('Choose a valid analysis start.');
  const validPoint = (point: Point) =>
    point && Number.isFinite(point.x) && Number.isFinite(point.y);
  if (
    (options.start.kind === 'point' && !validPoint(options.start.point)) ||
    (options.goal !== null && !validPoint(options.goal)) ||
    (options.start.kind === 'door' &&
      (!options.start.id || ![1, -1].includes(options.start.side)))
  )
    throw new Error('Start/destination coordinates must be finite.');
  const grid = walkingGrid(room, options.cellSizeM),
    solids = obstacles(room, plan),
    blocked = rasterize(room, grid, solids),
    free = new Uint8Array(blocked.length),
    allowed = new Uint8Array(blocked.length);
  const { capacity, centreRadius } = clearanceField(blocked, grid);
  let freeCount = 0,
    walkableCount = 0;
  for (let index = 0; index < blocked.length; index++) {
    if (blocked[index]) continue;
    free[index] = 1;
    freeCount++;
    if (capacity[index]! + EPSILON >= options.widthM) {
      allowed[index] = 1;
      walkableCount++;
    }
  }
  const { labels, components } = connectedComponents(grid, allowed, capacity);
  const largest = [...components].sort(
    (a, b) => b.count - a.count || a.id - b.id,
  )[0];
  const start = resolveStart(
    room,
    plan,
    options,
    grid,
    allowed,
    solids,
    largest?.representative ?? null,
  );
  const active = start.index === null ? -1 : labels[start.index]!;
  const states = new Uint8Array(blocked.length);
  let reachableCount = 0;
  for (let i = 0; i < states.length; i++) {
    if (blocked[i]) continue;
    if (!allowed[i]) states[i] = 1;
    else if (active >= 0 && labels[i] === active) {
      states[i] = 3;
      reachableCount++;
    } else states[i] = 2;
  }
  const area = grid.cellSizeM ** 2,
    disconnected =
      active < 0
        ? []
        : components.filter((component) => component.id !== active);
  const regions = disconnected
    .map((component) => ({
      id: component.id,
      areaM2: component.count * area,
      point: cellPoint(grid, component.representative),
    }))
    .sort((a, b) => b.areaM2 - a.areaM2)
    .slice(0, 20);
  const narrow = findNarrow(grid, free, capacity, centreRadius, options.widthM);
  for (const door of plan.openings.filter(
    (o) => o.kind === 'door' && o.widthM + EPSILON < options.widthM,
  )) {
    const wall = getWalls(room, plan).find((w) => w.id === door.wallId);
    if (wall)
      narrow.passages.unshift({
        id: door.id,
        kind: 'door',
        point: pointAt(wall, door.offsetM + door.widthM / 2),
        widthM: door.widthM,
        cellCount: 0,
      });
  }
  let routeStatus: WalkingResult['routeStatus'] = 'not-requested',
    distanceM: number | null = null,
    goalPoint: Point | null = options.goal,
    path = new Float32Array(0);
  if (options.goal) {
    const goal = pointCell(grid, options.goal);
    if (
      options.goal.x < 0 ||
      options.goal.y < 0 ||
      options.goal.x >= room.widthM ||
      options.goal.y >= room.lengthM ||
      goal === null
    )
      routeStatus = 'goal-outside';
    else if (!allowed[goal]) routeStatus = 'goal-blocked';
    else if (start.index === null) routeStatus = 'start-invalid';
    else if (labels[goal] !== active) routeStatus = 'unreachable';
    else {
      const route = astar(grid, allowed, start.index, goal);
      if (route) {
        routeStatus = 'found';
        distanceM = route.distanceM;
        goalPoint = cellPoint(grid, goal);
        const indices = compressRoute(route.indices, grid.cols);
        path = new Float32Array(
          indices.flatMap((index) => {
            const p = cellPoint(grid, index);
            return [p.x, p.y];
          }),
        );
      } else routeStatus = 'unreachable';
    }
  }
  return {
    grid,
    requestedCellSizeM: options.cellSizeM,
    states,
    clearanceM: capacity,
    narrow: narrow.mask,
    freeAreaM2: freeCount * area,
    walkableAreaM2: walkableCount * area,
    reachableAreaM2: active < 0 ? null : reachableCount * area,
    unreachableAreaM2:
      active < 0 ? null : (walkableCount - reachableCount) * area,
    componentCount: components.length,
    inaccessibleCount: disconnected.length,
    regions,
    narrowPassages: narrow.passages.slice(0, 30),
    narrowCount: narrow.passages.length,
    startStatus: start.status,
    startPoint: start.point,
    goalPoint,
    routeStatus,
    path,
    distanceM,
    elapsedMs: performance.now() - started,
  };
}
