# Walking-space analysis: algorithms and interview preparation

## A concise interview explanation

“I turn the applied room document into a conservative occupancy grid in a Web Worker. An exact squared Euclidean distance transform of the sampled grid provides a lower bound on available clearance. I retain only cells that can contain a circular walker across the entire cell, label connected components, and use A* with an octile heuristic to route between valid cells. The UI renders one heatmap bitmap and a compressed path. Debouncing, worker termination, request IDs, and input-key matching prevent stale results from appearing after an edit.”

## How to use it

Open a saved room's floor plan and enable **Walking space** in the toolbar or **Enable walking analysis** in the analysis panel. Choose a walking width and grid resolution. The width is the diameter of a circular walker, not an ergonomic or regulatory standard.

Choose an origin:

- **Auto** selects a well-cleared cell in the largest connected clear region. It does not prove that the region is accessible from an outside entry.
- **Custom** uses exact coordinates or a canvas pick.
- **Door** uses an interior approach point. Interior partitions offer either side; perimeter doors offer the inside side.

Pick a destination on the canvas or enter exact coordinates. Points resolve to their containing cell centres. Blocked or outside points are reported rather than silently moved to an unrelated free area. A path is calculated only when both cells support the chosen width and belong to the same connected component.

The reachability view uses green for reachable cells, purple for disconnected clear cells, and amber for insufficient width or narrow candidates. The clearance view shows a continuous amber-to-green capacity scale. Routes and endpoints appear above furniture; the heatmap sits below the room's objects. Heatmap and path visibility are separately controlled.

## 1. Rasterize physical obstacles

Coordinates remain in metres with origin at the room's north-west corner. The worker receives room dimensions, the current `FloorPlan`, and session options. It validates them before analysis.

Rotated furniture is represented by its rectangular footprint. Rugs are walkable. Walls use physical thickness, and door openings remove wall segments. Windows remain solid at floor level, matching the collision engine. Door apertures are assumed open; leaf motion and full swing obstruction remain separate collision diagnostics.

For each obstacle, examine cells inside its bounding box and use the existing convex SAT test to mark cells with positive-area obstacle intersection. A blocked cell conservatively represents its entire square. Partial cells extending beyond the room are blocked, and a one-cell occupied border surrounds the distance-transform grid.

The requested grid spacing is 0.025, 0.05, 0.1, or 0.2 m in the UI. The grid is capped at 60,000 cells. If needed, spacing doubles until the room fits that cap; the actual resolution and a coarsening warning are visible. This bounds work and memory rather than promising fine resolution for arbitrarily large rooms.

## 2. Compute conservative clearance

The worker uses a separable squared Euclidean distance transform: a lower envelope of parabolas for each row, followed by each column. This computes the exact squared distance between sampled cell centres in linear time in the number of cells. See [Felzenszwalb and Huttenlocher's distance-transform reference](https://cs.brown.edu/people/pfelzens/dt/) and its linked paper.

The transform is exact for the binary grid, not for the original continuous room geometry. The implementation converts it into a conservative geometric bound.

Let:

```text
h = cell side length
D = distance from a free cell centre to the nearest blocked cell centre
rCell = h / √2                 // cell half-diagonal

centre clearance lower bound = max(0, D - rCell)
safe cell diameter = max(0, 2 × (D - 2 × rCell))
```

The first half-diagonal accounts for a blocked square extending towards the free-cell centre. The second accounts for a walker centre anywhere inside the query square. A cell is accepted only if its safe diameter meets the selected walking width, within numerical tolerance. This is more conservative than checking whether the cell centre is merely unoccupied.

Coarse grids may reject a passage that would be usable in exact geometry. A finer grid can recover it. Values in the clearance heatmap are lower-bound grid estimates, not measured physical passage widths.

## 3. Calculate reachable floor and inaccessible regions

Clearance-qualified cells form a graph with cardinal and diagonal neighbors. Diagonal movement is allowed only when both adjacent cardinal cells are clear, preventing corner cutting.

A breadth-first component pass labels every connected clear region. Once a valid start is known, its component is reachable and other components are disconnected. Auto origin chooses the largest component and uses a high-clearance representative cell. Disconnected-region focus points are also valid representative cells rather than centroids that might lie inside furniture.

Area is estimated by cell count × cell area:

```text
reachable area + disconnected clear area = clearance-qualified area
clearance-qualified area + below-clearance area = unobstructed raster area
```

These are floor-cell areas available to the walker's centre. They are not the union of the body swept along every route, exact polygon floor area, or a standards-compliance score. If the chosen start is invalid, reachable/disconnected metrics are unknown (`null`), not falsely reported as zero. The UI shows a dash and an actionable start warning.

The full classification grid is retained. Up to 20 disconnected region summaries are returned, with the largest first; the panel displays up to eight focusable summaries. The component and disconnected counts cover all regions.

## 4. Find walking paths with A*

A* prioritizes nodes by the cost already traveled plus an admissible remaining-distance estimate. The implementation uses a binary min-heap, per-cell scores and parent arrays, and a closed set. See [Red Blob Games' A* implementation guide](https://www.redblobgames.com/pathfinding/a-star/implementation.html) for the graph-search foundation.

Movement costs are `h` for cardinal steps and `√2 × h` for diagonals. The octile heuristic matches those movements:

```text
dx = absolute column difference
dy = absolute row difference
heuristic = h × (max(dx, dy) + (√2 - 1) × min(dx, dy))
```

The heuristic is consistent for this graph. With nonnegative movement costs, closing a node does not require reopening it. A component mismatch rejects an impossible route before search. A valid route is shortest on the conservative grid; it is not claimed to be the continuous world's globally shortest path.

Path reconstruction follows parent pointers. Compression removes only collinear grid steps, preserving every bend. There is no unchecked line-of-sight smoothing across corners or furniture. Path length is the cell-centre route length; it excludes the short requested-point-to-centre offset and any outside-room entry approach.

The flood-fill and A* share the same neighbor function, so their connectivity rules cannot disagree about diagonal corners.

## 5. Detect narrow passages and entry problems

The engine reports two kinds of narrow locations:

1. Door openings whose stored width is less than the walking width. This test is independent of raster resolution.
2. Grid bottleneck candidates: clearance-rejected free cells that form local ridges of the distance field across a potential channel. The channel must continue in both longitudinal directions. This suppresses ordinary wall margins and corner ridge tips. Adjacent ridge cells are clustered into candidate locations.

The second rule is a heuristic, not a complete geometric medial-axis or minimum-cut analysis. It may miss short, curved, or irregular bottlenecks and may need refinement near quantized obstacles. It does not control path validity: the clearance-qualified graph remains authoritative for routing and connected areas. Warnings are explicitly labeled candidates with conservative grid widths.

The response includes the total narrow count, a full ridge mask, and up to 30 location summaries. The panel shows up to eight summaries; the canvas shows up to 20 representative markers plus the full ridge mask.

A selected entry door also receives a direct geometric approach check. Its width must fit the circular walker. A capsule-style check covers the route from the opening midpoint to the interior sample point using an oriented strip and endpoint circles against actual obstacles. This prevents an entry origin from silently jumping past furniture blocking the doorway. A missing, narrow, obstructed, outside, or clearance-blocked origin produces a distinct warning.

## Worker architecture

```mermaid
flowchart LR
  Room[Applied room + session options] --> Debounce[150 ms debounce]
  Debounce --> Worker[Dedicated walking worker]
  Worker --> Raster[Obstacle raster]
  Raster --> EDT[Distance transform + safe cells]
  EDT --> Regions[Connected components]
  Regions --> AStar[A* route]
  EDT --> Narrow[Narrow candidates]
  AStar --> Result[Typed-array result]
  Narrow --> Result
  Result --> UI[Heatmap, route, metrics, warnings]
```

The browser worker is created with a static `new Worker(new URL('./walking.worker.ts', import.meta.url), { type: 'module' })` expression, allowing Vite to bundle it separately. See [Vite's worker documentation](https://vite.dev/guide/features.html#web-workers).

Each job has a request ID and a matching input key. New inputs hide old results immediately, debounce a replacement, and terminate any obsolete worker. Termination stops synchronous CPU work already running, whereas a cancellation message alone would wait behind that work. Late responses are ignored. Unmount and disabling analysis cancel timers and workers. A 30-second timeout, startup/runtime errors, and message errors produce retryable UI feedback.

There is no expensive synchronous main-thread fallback if worker support fails. Room editing remains usable. `Recalculate` explicitly retries a failed job.

Cell states, conservative clearance, narrow masks, and route coordinates are returned in transferable typed-array buffers. The worker relinquishes ownership instead of cloning those large buffers. The main thread converts the result into one bounded bitmap, rendered by a single non-interactive Konva Image. A separate annotation pass draws routes, start/goal markers, and focus markers above the room objects. It does not create thousands of Konva rectangles.

Walking analysis runs against applied document edits. Collision checks can still run on transient drag previews; the walking overlay pauses during those previews, then recalculates after a committed drag. This avoids spawning expensive jobs for every pointer event or presenting old heatmaps as current moving geometry.

## State and persistence

Walking options, endpoints, display choices, and results are session-only. They do not enter room history or IndexedDB and do not mark the project dirty. The saved room geometry remains the source of truth. Undo/redo, edits, and reopened rooms trigger new derived analyses when enabled. No schema or database migration is needed.

## Source map

- `src/lib/walking/grid.ts`: cell mapping, shared neighbors, squared distance transform, component labeling.
- `src/lib/walking/astar.ts`: min-heap A*, costs, heuristic, safe route compression.
- `src/lib/walking/engine.ts`: obstacle rasterization, conservative clearance, entry checks, regions, narrow candidates, and result assembly.
- `src/lib/walking/types.ts` / `protocol.ts`: worker request/response contract, error handling, transfer lists.
- `walking.worker.ts`: browser worker entry.
- `walking-worker-client.ts`: cancellable job lifecycle and timeout.
- `use-walking-analysis.ts`: debouncing, stale-result protection, and React state.
- `walking-panel.tsx` / `walking-overlay.tsx`: controls, metrics, warnings, bitmap rendering, and route annotations.
- `scripts/verify-walking-worker.mjs`: production-bundle smoke test in an isolated Node worker thread, with only browser messaging adapted.

## Complexity and testing

The distance transform and component labeling are linear in cell count. A* is `O((V + E) log V)` with a heap; each grid node has at most eight neighbors. Rasterization depends on obstacle bounding-box coverage. Narrow-ridge probing also depends on the selected width/grid-spacing ratio. The cap bounds input size, not a guaranteed calculation time.

Tests compare distance transforms to brute force and A* to Dijkstra, test corner-cut prevention, doorway width changes, rotated furniture, door origins and blocked approaches, disconnected regions, invalid points, rugs/windows, bounded resolution, and empty space. Worker tests cover request IDs, buffer ownership transfer, cancellation, stale results, errors, timeouts, and retry. UI tests cover unit conversion, controls, region focus, document/history isolation, and the complete editor analysis workflow.

`npm run check` also builds and runs the emitted worker bundle in an isolated Node thread. The smoke test confirms a route at 0.6 m width, no route through the same doorway at 1.5 m width, and typed-array message delivery. This verifies the production worker script, not browser canvas appearance or actual browser Worker construction. Browser review remains blocked by this environment's permissions.
