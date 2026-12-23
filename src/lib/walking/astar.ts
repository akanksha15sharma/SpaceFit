import { neighbors, type Grid } from './grid';
class MinHeap {
  private entries: { index: number; score: number }[] = [];
  push(value: { index: number; score: number }) {
    this.entries.push(value);
    let i = this.entries.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.entries[parent]!.score <= value.score) break;
      this.entries[i] = this.entries[parent]!;
      i = parent;
    }
    this.entries[i] = value;
  }
  pop(): { index: number; score: number } | undefined {
    const root = this.entries[0],
      last = this.entries.pop();
    if (!last || this.entries.length === 0) return root;
    let i = 0;
    while (i * 2 + 1 < this.entries.length) {
      let child = i * 2 + 1;
      if (
        child + 1 < this.entries.length &&
        this.entries[child + 1]!.score < this.entries[child]!.score
      )
        child++;
      if (this.entries[child]!.score >= last.score) break;
      this.entries[i] = this.entries[child]!;
      i = child;
    }
    this.entries[i] = last;
    return root;
  }
}
export interface Route {
  indices: number[];
  distanceM: number;
}
export function astar(
  grid: Grid,
  allowed: Uint8Array,
  start: number,
  goal: number,
): Route | null {
  if (
    allowed.length !== grid.cols * grid.rows ||
    !Number.isInteger(start) ||
    !Number.isInteger(goal) ||
    start < 0 ||
    goal < 0 ||
    start >= allowed.length ||
    goal >= allowed.length ||
    !allowed[start] ||
    !allowed[goal]
  )
    return null;
  const scores = new Float64Array(allowed.length);
  scores.fill(Infinity);
  const previous = new Int32Array(allowed.length);
  previous.fill(-1);
  const closed = new Uint8Array(allowed.length);
  const open = new MinHeap();
  const heuristic = (index: number) => {
    const dx = Math.abs((index % grid.cols) - (goal % grid.cols)),
      dy = Math.abs(
        Math.floor(index / grid.cols) - Math.floor(goal / grid.cols),
      );
    return (
      grid.cellSizeM * (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy))
    );
  };
  scores[start] = 0;
  open.push({ index: start, score: heuristic(start) });
  for (let entry = open.pop(); entry; entry = open.pop()) {
    const current = entry.index;
    if (closed[current]) continue;
    if (current === goal) {
      const indices: number[] = [];
      for (let at = goal; at !== -1; at = previous[at]!) indices.push(at);
      return { indices: indices.reverse(), distanceM: scores[goal]! };
    }
    closed[current] = 1;
    for (const next of neighbors(grid, current, allowed)) {
      if (closed[next.index]) continue;
      const candidate = scores[current]! + next.cost;
      if (candidate < scores[next.index]!) {
        scores[next.index] = candidate;
        previous[next.index] = current;
        open.push({
          index: next.index,
          score: candidate + heuristic(next.index),
        });
      }
    }
  }
  return null;
}
/** Remove only collinear grid steps. No unvalidated line-of-sight shortcuts. */
export function compressRoute(indices: number[], cols: number): number[] {
  if (indices.length < 3) return indices;
  const result = [indices[0]!];
  for (let i = 1; i < indices.length - 1; i++) {
    const a = indices[i - 1]!,
      b = indices[i]!,
      c = indices[i + 1]!;
    if (
      (b % cols) - (a % cols) !== (c % cols) - (b % cols) ||
      Math.floor(b / cols) - Math.floor(a / cols) !==
        Math.floor(c / cols) - Math.floor(b / cols)
    )
      result.push(b);
  }
  result.push(indices.at(-1)!);
  return result;
}
