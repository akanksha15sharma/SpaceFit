# SpaceFit studio interface

The redesign uses an ivory/forest visual system, larger Manrope headings, restrained sage surfaces and shared spacing, borders, shadows and readable button states. `src/styles/studio.css` provides a scoped presentation layer over existing feature styles. It is loaded with the global theme; feature logic and document validation remain separate.

## What changed

- **Landing:** editorial interior photography, bento feature cards, restrained section entrances, responsive navigation, an isometric concept preview and an optional live Three.js preview. The live preview reuses the existing room viewer, including orbit controls, finishes, camera presets and snapshot exports. It loads only after choosing Explore 3D.
- **Workspace:** real project/room/furniture/floor-area metrics, loading/error/empty states, recent project links and thumbnails derived from saved geometry. Template photographs load lazily; their displayed starting dimensions still come from the actual room templates.
- **Projects:** clearer project navigation, larger room previews and cards, coordinated creation/edit/delete forms, import/export panels and consistent loading/disabled styles.
- **Editor:** a compact desktop navigation rail, grouped sticky toolbar, collapsible furniture and property panels, a larger responsive canvas, explicit fit state and more readable controls. Hiding a panel retains its mounted forms and filters, so unsubmitted input is not discarded.
- **Furniture/library:** shaded SVG illustrations with cushions, legs, materials and contact shadows. These are representative product illustrations, not vendor photographs. Search, categories, dimensions, unit conversion and placement behavior use the same existing catalog. Library cards reveal placement guidance and link to room selection.
- **Analytics/optimization:** coordinated metric cards, expense bars, comparison tables, preview cards, controls and status messaging. Scores, totals, warnings and worker calculations are unchanged.
- **Settings/guide:** appearance preferences, local-data/backup guidance, actual canvas keyboard shortcuts and coordinated reading surfaces. The existing compact-card preference and its storage key are retained.

## Canvas framing

`useEditorViewport` owns presentation-only size, pan/zoom and the auto-fit flag. The displayed transform is derived from the current room and measured canvas while auto-fit is enabled. Resizing the viewport, changing room dimensions or toggling panels reframes the room. Intentional pan, zoom or focusing an analysis point switches to a manual transform. Fit room returns to automatic framing.

`editorCanvasSize` uses available width and viewport height with practical minimum/maximum sizes. `PlanCanvas` measures its container with ResizeObserver and listens for window height changes, cleaning up both subscriptions. Its shadow, labels, handles and grid remain scaled in screen pixels, while room/furniture geometry remains in metres. Zoom/fit permits 0.1–1,200 px/m, allowing a 100 m room to fit a narrow screen with dimension margins.

Changing view or panels does not create room commands, add history, mark a room dirty or write IndexedDB. Existing undo/redo, explicit saves, revision checks and route-leave protection remain authoritative.

## Demo and data boundaries

`createPreviewRoom` creates deterministic sample rooms from the same catalog and room templates. It clamps rotated furniture using existing placement rules and does not access the project store or repository. The landing demo's selection, arrangement and view state remain separate from saved projects.

No project schema, database version, repository, price data, furniture identity or existing preference key was migrated or reset. Saved room thumbnails read current geometry, partitions, openings and furniture rather than persisting a second layout.

## Motion, accessibility and performance

Motion is limited to brief hover/press feedback, view transitions and one entrance per revealed landing/workspace section. Reduced-motion preferences remove animations/transitions and keep reveal content visible. Unsupported IntersectionObserver environments show the content directly. There is no autoplaying 3D scene or looping decorative animation.

Native buttons, disclosures, form labels, panel expanded state, keyboard focus, navigation labels and existing canvas shortcuts remain available. Dark buttons keep white text and disabled controls use opaque readable surfaces. The live viewer retains demand rendering and existing quality limits; Three.js remains excluded from the static landing/workspace/library/2D dependency graph. No new runtime dependencies were added.

## Verification

Tests cover every demo-room/arrangement/rotation combination, live-preview wiring through a mocked renderer, canvas size limits, large-room framing, automatic versus manual view behavior, and collapse/reopen behavior that preserves local inputs, filters and undo state. Existing tests continue to exercise project storage, editing, collisions, walking, optimization, budgets and exports. DOM tests do not establish real WebGL rendering or canvas hit testing.

The optional Chrome harness was attempted with normal startup and again with crash reporting disabled. This environment rejected the required socket operations, so actual browser appearance, touch behavior and WebGL output remain unverified. The final validation and Git publication outcome are recorded below rather than inferred from a successful build.

### Final results

- Typecheck, ESLint and production build passed.
- All 177 tests across 42 files passed using a 30-second per-test allowance; repository test settings were not changed.
- Walking, analytics and optimizer production-worker smoke tests passed.
- Lazy dependency/size and deployment checks passed. The largest JavaScript chunk is 396.9 kB, below the existing 500 kB budget.
- Formatting and patch whitespace checks passed.
- Actual browser rendering remains blocked by socket permissions; no successful browser screenshots or WebGL visual review are claimed.
- Git staging was attempted, but creating `.git/index.lock` failed because the Git metadata mount is read-only. No commit or push was performed.
