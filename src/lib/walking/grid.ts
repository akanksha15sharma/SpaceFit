import type { Point } from '../floor-plan';
export interface Grid {
  cols: number;
  rows: number;
  cellSizeM: number;
}
export const cellPoint = (grid: Grid, index: number): Point => ({
  x: ((index % grid.cols) + 0.5) * grid.cellSizeM,
  y: (Math.floor(index / grid.cols) + 0.5) * grid.cellSizeM,
});
export function pointCell(grid: Grid, point: Point): number | null {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y) ||
    point.x < 0 ||
    point.y < 0
  )
    return null;
  const col = Math.floor(point.x / grid.cellSizeM),
    row = Math.floor(point.y / grid.cellSizeM);
  return col < grid.cols && row < grid.rows ? row * grid.cols + col : null;
}
/** Shared by flood fill and A*: diagonal motion never cuts a blocked corner. */
export function neighbors(
  grid: Grid,
  index: number,
  allowed: Uint8Array,
): { index: number; cost: number }[] {
  const x = index % grid.cols,
    y = Math.floor(index / grid.cols);
  const result: { index: number; cost: number }[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= grid.cols || ny >= grid.rows) continue;
      const next = ny * grid.cols + nx;
      if (!allowed[next]) continue;
      if (
        dx &&
        dy &&
        (!allowed[y * grid.cols + nx] || !allowed[ny * grid.cols + x])
      )
        continue;
      result.push({
        index: next,
        cost: grid.cellSizeM * (dx && dy ? Math.SQRT2 : 1),
      });
    }
  return result;
}
/** Exact squared Euclidean distance transform of a binary sampled grid in O(rows*cols). */
export function squaredDistanceTransform(
  blocked: Uint8Array,
  cols: number,
  rows: number,
): Float64Array {
  if (
    !Number.isInteger(cols) ||
    !Number.isInteger(rows) ||
    cols < 1 ||
    rows < 1 ||
    blocked.length !== cols * rows
  )
    throw new Error('Invalid distance grid.');
  const temp = new Float64Array(blocked.length),
    output = new Float64Array(blocked.length);
  function line(values: Float64Array): Float64Array {
    const size = values.length,
      result = new Float64Array(size),
      sites = new Int32Array(size),
      breaks = new Float64Array(size + 1);
    let count = -1;
    for (let q = 0; q < size; q++) {
      if (!Number.isFinite(values[q])) continue;
      let intersection = -Infinity;
      while (count >= 0) {
        const v = sites[count]!;
        intersection =
          (values[q]! + q * q - (values[v]! + v * v)) / (2 * (q - v));
        if (intersection > breaks[count]!) break;
        count--;
      }
      count++;
      sites[count] = q;
      breaks[count] = count === 0 ? -Infinity : intersection;
      breaks[count + 1] = Infinity;
    }
    if (count < 0) {
      result.fill(Infinity);
      return result;
    }
    let k = 0;
    for (let q = 0; q < size; q++) {
      while (breaks[k + 1]! < q) k++;
      const v = sites[k]!;
      result[q] = (q - v) * (q - v) + values[v]!;
    }
    return result;
  }
  for (let y = 0; y < rows; y++) {
    const values = new Float64Array(cols);
    for (let x = 0; x < cols; x++)
      values[x] = blocked[y * cols + x] ? 0 : Infinity;
    temp.set(line(values), y * cols);
  }
  for (let x = 0; x < cols; x++) {
    const values = new Float64Array(rows);
    for (let y = 0; y < rows; y++) values[y] = temp[y * cols + x]!;
    const transformed = line(values);
    for (let y = 0; y < rows; y++) output[y * cols + x] = transformed[y]!;
  }
  return output;
}
export interface Component {
  id: number;
  count: number;
  representative: number;
}
export function connectedComponents(
  grid: Grid,
  allowed: Uint8Array,
  clearance?: Float32Array,
): { labels: Int32Array; components: Component[] } {
  const labels = new Int32Array(allowed.length);
  labels.fill(-1);
  const queue = new Int32Array(allowed.length);
  const components: Component[] = [];
  for (let seed = 0; seed < allowed.length; seed++) {
    if (!allowed[seed] || labels[seed] !== -1) continue;
    const id = components.length;
    let head = 0,
      tail = 1,
      representative = seed;
    queue[0] = seed;
    labels[seed] = id;
    while (head < tail) {
      const index = queue[head++]!;
      if (
        clearance &&
        (clearance[index] ?? 0) > (clearance[representative] ?? 0)
      )
        representative = index;
      for (const next of neighbors(grid, index, allowed))
        if (labels[next.index] === -1) {
          labels[next.index] = id;
          queue[tail++] = next.index;
        }
    }
    components.push({ id, count: tail, representative });
  }
  return { labels, components };
}
