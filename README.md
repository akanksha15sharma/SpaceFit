# SpaceFit

A frontend interior-planning application for measured room layouts, furniture placement, walking-space analysis and budget planning. Built with React, strict TypeScript, Vite, Tailwind CSS, locally owned shadcn-style controls and Zustand.

## Getting started

Use Node.js **22.12 or newer within 22.x** and npm. The Node major is recorded in `.nvmrc`; dependency versions are recorded in `package-lock.json`.

```sh
npm ci
npm run dev
```

Create a project at `/projects`, add a room and choose **Open floor plan**. Save applied edits with **Save floor plan**. Use **Export & backup** for portable files.

```sh
npm run check
npm run format:check
npm run preview
```

The preview command serves the `dist` directory produced by the build.

## Features

- Projects and rooms: templates, metric/imperial dimensions, renaming, duplication and confirmed deletion.
- 2D editor: partitions, doors, windows, dimension labels, grid snapping, zoom, pan and bounded undo/redo history.
- Furniture: a searchable, categorized catalog of 15 pieces, realistic planning dimensions, placement, rotation, resizing, duplication and editable properties.
- Placement diagnostics: SAT collision checks, wall intersections, door obstruction and clearance warnings with canvas highlights.
- Walking analysis: configurable walker widths, A* routes, disconnected areas, narrow-passage candidates and heatmaps calculated in Web Workers.
- Layout optimization: seeded heuristic search, weighted collision/space/access scores, locked furniture, ranked alternatives, previews and undoable Apply.
- 3D viewer: shared room geometry, opening voids, furniture, materials, lighting, cutaway walls, camera presets and orbit controls.
- Budgets and analytics: per-piece prices, currency and room budget limits, category expenses, occupancy, usable floor and connectivity scores, and current-versus-saved comparisons.
- Exports: 2D PNG/PDF, 3D PNG/PDF snapshots, itemized budget PDF/JSON and complete project JSON.
- Import: size-limited, versioned JSON validation and review before saving an independent project.

The landing page includes an illustrative concept preview and an optional live 3D room demo, loaded on demand. The design library browses the actual editor catalog. No AI service, account system, backend or cloud synchronization is included.

## Architecture

```text
src/
  app/                 Routing, metadata, workspace shell and error pages
  components/          Shared controls and furniture thumbnails
  features/
    projects/          Model, IndexedDB repository, Zustand store and project UI
    editor/            Konva canvas, inspectors, history, analysis and optimizer
    viewer/            Lazy Three.js scene, camera controls and capture UI
    analytics/         Budget dashboard and spatial-analysis worker
    transfer/          Download controls and validated project import
    library/           Searchable editor furniture catalog
    landing/           Public landing page and illustrative preview
    workspace/         Overview and local display preferences
    settings/          Preference controls
  styles/              Shared studio presentation and responsive layouts
  lib/                 Geometry, collision, A*, optimizer, scoring and export rules
  test/                DOM and IndexedDB test setup
scripts/               Metadata build plugin and verification scripts
public/                Favicon variants and social preview image
```

Geometry is stored in metres. Pure commands produce validated room snapshots; the editor owns its draft and history. Zustand coordinates committed projects. IndexedDB saves whole project records in revision-checked transactions. Views, exports and analytics derive from that model rather than maintaining separate room documents.

Three.js remains lazy-loaded when browsing the workspace, catalog or 2D editor. Runtime chunks are independently cached; a production-manifest check enforces loading boundaries and a 500 kB per-JavaScript-file budget.

## Deployment

The project includes `vercel.json` for Vite, `npm ci`, `npm run build`, the `dist` output directory, explicit application-route rewrites, cache policy and response headers. Unknown asset requests are not rewritten to HTML. GitHub Actions runs the automated checks on pull requests and pushes to `main`.

Import the repository into Vercel with its root directory set to the repository root. Select Node.js 22.x. No backend credentials are required.

For canonical metadata, set the optional public `VITE_SITE_URL` to your intended HTTPS origin. If omitted, Vercel's `VERCEL_PROJECT_PRODUCTION_URL` supplies the production domain. `.env.example` documents the setting. Production builds with a known origin generate canonical/Open Graph URLs and a landing-page sitemap. Preview builds and local builds without a domain remain non-indexable; application routes are excluded from indexing.

See [GitHub and Vercel deployment](docs/deployment.md) for initialization, deployment settings, environment behavior, verification results and remaining release checks. This repository has not been published or deployed by the preparation process.

## Data and implementation limits

Projects are stored in the current browser profile and origin. A new domain, protocol or port has separate storage. Clearing browser data can remove projects; export a JSON backup before moving domains or profiles. Browser quotas/private-mode restrictions can prevent saves. IndexedDB is local persistence, not cloud backup. Cross-tab revisions prevent silent overwrites but do not merge concurrent changes.

New room creation in the workspace and JSON project backups are limited to 100 rooms; larger existing records are not truncated. Each room supports up to 200 furniture items, 100 partitions and 200 openings. Optimization is limited to 40 furniture items; JSON backups are limited to 5 MiB. Rooms have rectangular perimeters. Diagnostics are advisory and do not establish structural safety or accessibility compliance. Walking/occupancy metrics are grid estimates; heuristic search does not guarantee a global optimum.

Prices are entered per piece in integer minor units. Currency selection relabels amounts rather than converting them; reports exclude tax, shipping and installation. PDF images fit an A4 page rather than a guaranteed architectural print scale. Text PDFs use a built-in Latin font and are not tagged PDF/UA documents; JSON preserves full Unicode data.

Landing photographs are requested from Unsplash and fonts from Google Fonts. Core planning data stays local, but these visual resources and the app's static files require network access. There is no service worker or guaranteed offline-first loading.

## Validation

| Command                                   | Purpose                                                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                           | Typecheck, ESLint, Vitest, production build, three emitted-worker smoke tests, bundle graph/size and deployment-asset/config checks |
| `npm run format:check`                    | Prettier formatting                                                                                                                 |
| `npm run test:watch`                      | Interactive test development                                                                                                        |
| `npm run test:browser`                    | Optional Chrome workflow harness after a build                                                                                      |
| `npm audit --omit=dev --audit-level=high` | Dependency advisory audit, requiring registry access                                                                                |

DOM tests use fake-indexeddb and mock canvas drawing where necessary. Production workers are exercised in Node worker threads with adapted browser messaging. These checks do not establish real canvas hit testing, WebGL appearance or Vercel's live response behavior.

Chrome workflow verification remains blocked here by socket permissions, and the dependency advisory audit could not reach the npm registry. Git initialization was also blocked by a read-only `.git` mount. The [deployment guide](docs/deployment.md) records these limits and the commands to complete them in a normal development environment.

## Technical documentation

- [Architecture and interview walkthrough](docs/interview.md)
- [Studio interface, framing and data-preservation notes](docs/ui-redesign.md)
- [Project data model](docs/project-workspace.md)
- [2D coordinates and editing](docs/floor-plan-editor.md)
- [Furniture](docs/furniture-system.md), [collision geometry](docs/collision-engine.md) and [walking algorithms](docs/walking-analysis.md)
- [3D transformations and rendering](docs/3d-viewer.md)
- [Heuristic optimization](docs/layout-optimizer.md)
- [Budget model and spatial analytics](docs/budget-analytics.md)
- [Export/import architecture and format limits](docs/exports-imports.md)
- [Deployment and release verification](docs/deployment.md)

No project license file has been selected.
