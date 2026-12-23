# Export, import and release polish

## Available workflows

Open **Export & backup** above the editor. Choose a format and download it. Exports use the current committed editor draft, including unsaved edits; temporary drag previews must finish first. Export does not add undo history or save to IndexedDB.

| Content                 | Formats   | Details                                                                                               |
| ----------------------- | --------- | ----------------------------------------------------------------------------------------------------- |
| 2D floor plan           | PNG, PDF  | Full room, furniture, walls, opening symbols and dimension labels, independent of canvas pan and zoom |
| 3D camera snapshot      | PNG, PDF  | Buttons inside the 3D viewer capture the current camera, finishes, cutaway and selection              |
| Room budget report      | PDF, JSON | Itemized prices, category totals, limit, remaining budget and unpriced count                          |
| Complete project backup | JSON      | Every room, dimensions, layout, locks, furniture prices, budgets and project metadata                 |

The workspace also exports its selected saved project directly. Editor backups replace that project's current room with the draft while retaining its other rooms. Budget JSON reports are reports, not importable project backups.

PDF images are fitted to an A4 page while preserving aspect ratio; they are planning illustrations, not drawings printed at a guaranteed architectural scale. Budget PDFs contain searchable, paginated text. The small writer uses built-in Helvetica: names are transliterated where possible and unsupported characters become `?`. JSON and PNG preserve the original names. PDFs are not tagged PDF/UA documents.

## Export architecture

`features/transfer` owns the controls, pending states, errors and import review. Domain functions live in `lib/project-transfer.ts` and `lib/export`:

- `plan-image.ts` creates a separate, bounded-resolution canvas from metre geometry. Rotated furniture uses the shared corner function; wall segments and openings use the same floor-plan model. The renderer fills an opaque background and adds dimensions before encoding PNG or JPEG.
- `scene-snapshot.ts` renders the current Three.js scene and camera, then immediately copies the renderer canvas to a 2D canvas in the same synchronous task. This captures the default WebGL buffer before it is discarded, without enabling persistent `preserveDrawingBuffer`. Encoding happens after the copy. Missing or lost contexts fail with an actionable message; render failures disable snapshot controls.
- `pdf.ts` writes a scoped PDF 1.4 document: object table, content streams, byte-accurate xref offsets, pagination and optional JPEG XObjects. It escapes PDF text strings. Floor plans and snapshots embed JPEG images; budget reports use text objects. This keeps the download helper about 2.7 kB minified and avoids a large PDF dependency. Broader typography, tagged documents or vector drawing requirements would justify an established PDF library.
- `budget-report.ts` reuses the budget reducer so exported totals match the dashboard. Reports carry currency codes and minor-unit values. Missing prices remain explicit. They retain the dashboard's assumptions: no tax, shipping, installation or exchange conversion.

PNG/PDF rendering and report code load dynamically when requested. `downloadBlob` uses a browser download link, sanitizes filenames and revokes object URLs after initiation. Success means the download was prepared; the browser manages its final destination. Export controls remain disabled during a save or transient canvas preview.

## JSON contract and import validation

Project JSON uses a versioned envelope:

```json
{
  "format": "spacefit-project",
  "version": 1,
  "exportedAt": "2026-12-19T00:00:00.000Z",
  "project": { "schemaVersion": 1 }
}
```

The abbreviated project above stands for the complete existing `Project` document; it is not a valid backup by itself.

In **My spaces**, choose a JSON backup. The UI reads and validates it, previews the project name and room/furniture counts, then offers **Import as new project**. Cancel clears the preview. Malformed or unsupported files produce an error without writing storage.

The file is limited to 5 MiB before reading and again by UTF-8 byte size before parsing. Export enforces the same limit. The parser checks the format/version and validates the complete project with the existing runtime model and geometry validators, including supported units, finite dimensions, unique layout identities, furniture bounds, openings, prices and budget settings. It also limits imports to 100 rooms, rejects duplicate room IDs and rejects prototype-related keys throughout the parsed document. Existing per-room limits remain 200 furniture items, 100 partitions and 200 openings. Excessively nested extension data is rejected rather than overflowing traversal.

A validated import is cloned into a new project UUID and new room UUIDs, with a fresh timestamp and revision zero. Layout-local IDs remain unchanged so wall-opening references stay valid. The name gets an imported suffix. This lets the same backup be imported repeatedly without replacing existing projects. The existing Zustand store and IndexedDB transaction perform the final validation and durable write with `expectedRevision = null`; errors preserve the preview for retry. No separate storage schema or import database is introduced.

## Responsive UI and accessibility

Transfer panels wrap controls on narrow screens, expose native file/select/summary controls, announce progress through status regions and errors through alerts, and prevent duplicate operations. New controls have visible keyboard focus. The mobile navigation exposes expanded/controlled state; Escape closes it and restores toggle focus. Closed mobile navigation is hidden from keyboard traversal. Editor view/history buttons have larger mobile targets. Viewer labels have stronger contrast and larger type. Panel transitions respect reduced-motion preferences, including animations as well as transitions.

These changes establish specific keyboard and semantic behavior; they are not a claim of a complete WCAG audit. Browser layout, canvas hit testing and WebGL appearance still require a working browser environment.

## 3D bundle optimization

The earlier lazy viewer was approximately 980 kB minified. It now has explicit, independently cached boundaries for Three core, the WebGL renderer, Fiber and the shared canvas reconciler. The scene imports Drei OrbitControls directly and uses native `EdgesGeometry` line segments for selection, removing the thick-line helper's dependency path. Geometry is disposed when replaced.

The largest emitted JavaScript chunk is approximately **390 kB**, below Vite's unchanged 500 kB advisory threshold. The viewer feature itself is approximately **34 kB**; its required runtime is still substantial. Splitting improves caching and loading boundaries; it does not mean the entire 3D runtime shrank to 34 kB.

`onlyExplicitManualChunks` prevents an automatic dependency move from pulling unrelated modules into the viewer boundary. Konva and Fiber share a separately cached React reconciler, so opening the 2D editor does not eagerly load the Three runtime. `test:bundles` traverses Vite's production manifest using static imports, checks that landing/workspace/2D entries exclude the 3D modules, verifies that the viewer includes them, and enforces a 500 kB per-JavaScript-file budget.

## Verification and browser limitation

Automated coverage includes complete backup round trips with IndexedDB, independent imported identities, malformed/oversized/unsupported files, invalid geometry/budgets, duplicate rooms, unsafe keys, review-before-import, cancellation, storage failure, current-draft exports, all editor format routes, PNG/PDF error states, paginated PDFs and xref byte offsets, budget totals, synchronous snapshot capture and lost contexts, plus navigation state and Escape focus restoration.

`npm run check` runs typecheck, lint, tests, production build, three production-worker smoke tests, bundle graph/size checks and deployment configuration/asset checks. Formatting is checked separately with `npm run format:check`. A generated three-page text PDF was also accepted by `pdfinfo` and its first/last items and footer extracted with `pdftotext`.

Real-browser verification was attempted with installed Chrome 148. A localhost server failed with `listen EPERM`. Serving built files through DevTools request interception avoided the server requirement, but Chrome itself exited with SIGTRAP after `crashpad ... setsockopt: Operation not permitted`. Browser workflows could not execute in this environment. No successful browser screenshots, PNG pixel review, WebGL rendering, downloads or pointer tests are claimed.

An optional harness is available as `npm run test:browser` after building, on a machine where Chrome can start. Set `CHROME_BIN` for a different executable. It uses a temporary profile, local production files through DevTools interception, and temporary download/screenshot artifacts. It attempts UI project creation, furniture/budget save, all export formats, reload persistence, JSON rejection/import, mobile width/focus/reduced motion and 3D capture, and checks for uncaught browser exceptions. The harness itself remains unverified past startup here. It is intentionally separate from the portable automated check.

## Interview explanation

“I export from the domain model so a 2D image includes the entire room regardless of the editor camera. A 3D snapshot is different: I render the current camera and synchronously copy the GPU canvas before asynchronous encoding. I keep project backups versioned and validate imported data at the boundary, then reuse the normal IndexedDB repository to save a new identity. I test the PDF's byte structure and extract its text with an independent tool. For performance, I split the 3D runtime at deliberate caching boundaries and verify the actual static dependency graph so a shared reconciler cannot accidentally make Three eager. I distinguish tests that passed from browser workflows blocked by the environment.”

Tradeoffs to discuss: raster versus vector floor-plan PDF, built-in fonts versus international typography, explicit portable backups versus cloud sync, safe new-project imports versus merge semantics, and chunk splitting versus reducing total runtime code. Future work could include tagged PDFs, Unicode font embedding, named export scales, and verified browser regression coverage.
