# SpaceFit interview walkthrough

## A 60-second explanation

“SpaceFit is a frontend interior-planning application with persistent rooms, a dimensioned Konva editor and a synchronized Three.js viewer. Geometry lives in metres, separate from the camera transform. Pure commands validate edits and create undo snapshots. Zustand coordinates committed projects and IndexedDB transactions prevent stale-tab overwrites. SAT checks collisions; worker-based walking analysis and heuristic layout search provide planning feedback. Prices use integer minor units and analytics derive from the current room. Users can export plans, snapshots, reports and versioned JSON backups, then import validated backups as independent projects.”

## Explain the architecture

Features own their UI, tests, and behavior. The app layer composes routes and the workspace shell. Shared geometry and furniture helpers have no rendering or persistence dependencies. The project repository owns IndexedDB transactions; the store coordinates async work and exposes committed state. The editor owns its draft until the user saves it.

This prevents a canvas node's temporary drag position from becoming the source of truth. A failed geometry edit never reaches history, and a failed save never appears as committed durable data.

## Why these technologies?

React provides composition; strict TypeScript catches contract mistakes, while runtime validation checks untrusted stored records. Vite builds a static client application without introducing a server framework. Tailwind and semantic CSS tokens support the design system, and locally owned shadcn-style primitives provide consistent controls. Feature styles are colocated rather than hidden in one large component.

React Router separates the public landing page, workspace, and lazy-loaded editor. Zustand provides a small asynchronous project coordinator and separate local display preferences. Context would also work at a small scale; selective subscriptions and an explicit external store make persistence operations easier to isolate. Not every input belongs in a global store.

React Konva supplies the scene graph and pointer interaction layer. Its nodes render the document; they do not define its schema. IndexedDB is appropriate for structured local project documents, but is not a backup or a secure account database.

## Explain the geometry

The room origin is its north-west corner, X increases rightward, and Y increases downward. World coordinates are metres. The camera maps them into pixels through `screen = world × scale + pan`. Zooming and panning do not change physical dimensions.

Furniture uses a centre pivot and an oriented rectangular footprint. A rotated item's four corners must stay inside the room. Pointer placement snaps in world units, and bounds clamping takes precedence at room edges. Numeric properties permit precise off-grid values. Height is saved metadata in a top-down editor.

See [the floor-plan walkthrough](floor-plan-editor.md) and [the furniture walkthrough](furniture-system.md) for formulas, gesture handling, and validation details.

## Explain undo and persistence

Wall, opening, room, and furniture commands all return a new validated room snapshot. The editor keeps up to 50 committed snapshots. One completed drag is one edit; camera and selection changes are not document edits. A new edit after undo discards redo history.

Saving replaces the current room in a project candidate and increments its revision. One IndexedDB read/write transaction checks the existing revision and writes the new record. UI success follows transaction completion. A conflict preserves the draft and asks the user to reopen the latest saved version. There is no automatic cross-tab merge or cloud sync.

See [the project data model](project-workspace.md) for storage boundaries and unit handling.

## Explain tests honestly

Vitest and Testing Library cover domain geometry, conversion, valid and rejected commands, history, project workflows, furniture filtering and properties, native drop-coordinate conversion, keyboard actions, legacy records, and IndexedDB conflicts. The current export/import phase adds round-trip backup validation, PDF byte structure and pagination, export UI orchestration, snapshot capture ordering and focus behavior. See [export/import verification](exports-imports.md#verification-and-browser-limitation) for current checks and browser limitations.

Tests use fake-indexeddb for transaction behavior. Inspector tests mock the canvas boundary; DOM drop/keyboard tests mock Konva drawing. They do not establish actual canvas hit testing or visual quality. Chrome and the local server could not start under this environment's permissions, so browser appearance and physical drag gestures remain unverified.

## Describe the landing page separately

The public landing preview is an illustrative, deterministic demonstration with fixed sample room types and CSS arrangements. The saved-room editor is a separate application feature with real measurements and persisted documents. Neither uses an AI service.

The design uses warm neutrals, sage accents, Manrope headings, restrained serif accents, and editorial imagery. Native FAQs, visible focus, reduced-motion preferences, labeled inputs, and DOM property controls establish an accessibility baseline. External fonts and imagery remain network dependencies.

## Explain the collision engine

“Furniture and thick wall segments become convex polygons. I first reject distant AABBs, then use SAT to test projections onto edge normals from both polygons. Signed exit distances give containment-correct separation hints. For non-penetrating pairs, nearest vertex-to-segment distances measure true Euclidean clearance. Door checks use an oriented approach rectangle and a conservative quarter-disc polygon that follows the hinge. The engine returns entity references and diagnostic data; it never moves objects or writes storage.”

“During dragging, animation-frame-coalesced candidate commands update a checked preview. Diagnostics and canvas highlights use that preview; history and IndexedDB still use the committed room. On drag end one command enters history. This keeps real-time feedback separate from durable document changes.”

See [the collision algorithms walkthrough](collision-engine.md) for formulas, tolerances, door approximation, policies, performance, and tests. Clearance targets are session preferences, not code-compliance claims. Saving with advisory conflicts is allowed.

## Explain walking-space analysis

“I rasterize obstacles in a Web Worker, use a squared Euclidean distance transform to calculate conservative clearance bounds, and label connected clear regions. A* uses a binary heap and an octile heuristic to find a shortest grid path without diagonal corner-cutting. A circular walker accounts for width rather than treating the person as a point. Results are typed arrays transferred back to the UI and painted as one heatmap bitmap.”

“I debounce applied edits, terminate obsolete workers, and match results to their request/input key. Old geometry results disappear immediately. This keeps expensive work off the main thread and prevents stale accessibility overlays. Analysis does not change history or saved projects.”

See [the walking-space walkthrough](walking-analysis.md) for clearance formulas, area definitions, origins, entry approach checks, narrow-passage heuristics, resolution tradeoffs, and worker lifecycle tests. The production worker bundle also runs in an isolated Node-thread smoke test; browser Worker and canvas integration remain unverified under this environment's permissions.

## What comes next?

Extend the conservative walking-grid engine with furniture-specific access zones and turning constraints. Add tagged/Unicode PDFs, named export scales, persistent layout comparison scenarios, schema migrations for breaking changes and verified browser regression coverage. Rugs remain walkable; other overlaps are flagged but savable. Structural checks, standards-compliance assessment and AI-service suggestions are outside this implementation. Private service credentials would require a backend boundary or an explicitly user-managed connection.

## Explain 3D, optimization, budget and portability

The [3D walkthrough](3d-viewer.md) explains centred X/Z geometry, vertical Y, opening voids and instancing. The [optimizer guide](layout-optimizer.md) explains seeded heuristic search and multi-objective scoring. The [budget guide](budget-analytics.md) explains integer prices, clearance-derived metrics and worker synchronization. The [export/import guide](exports-imports.md) explains raster exports, PDF construction, runtime validation and lazy bundle boundaries.

## Explain production preparation

“The application remains a static, local-data frontend. I pinned the tested Node major, added explicit SPA route rewrites and asset caching, and made canonical metadata depend on the actual production origin. Preview builds stay non-indexable. I replaced stale interface copy with implemented behavior and added regressions for serialization errors, worker cleanup and lazy viewer failures so a failed deployment chunk does not discard the editor draft. Build checks verify the emitted worker code, lazy dependency graph, metadata and deployment assets. I distinguish these checks from a real hosted-browser test and a dependency advisory audit, both of which need a less restricted environment.”

See [deployment and release verification](deployment.md) for setup, response policy, storage-origin migration, CI and outstanding checks.

## Explain the studio redesign

“I treated the new interface as a presentation change rather than a data rewrite. Workspace metrics and preview cards derive from saved records; the landing demo is deterministic and isolated. Canvas framing is separate state: automatic fitting reacts to container and room dimensions, while intentional pan/zoom takes control until Fit room is pressed. Collapsible panels stay mounted so their form drafts and filters survive. The actual Three.js viewer loads on demand, and lightweight shaded SVGs give catalog cards richer previews without creating a WebGL context per card. I preserve existing persistence, commands, history and worker boundaries.”

See [studio interface notes](ui-redesign.md) for implementation, accessibility, tests and browser-verification limits.
