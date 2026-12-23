# Budget planner and space analytics

The editor now includes a responsive budget and space dashboard. Set a room budget, select a currency, price individual furniture pieces, and inspect category expense bars. Compare the current draft with the last saved room before deciding whether to save. Every budget edit participates in the same undo/redo history as geometry.

## Data model and persistence

`FurnitureItem.priceCents?: number` stores the price of one placed piece in integer minor units. Missing means unpriced; zero means explicitly free. Prices are user-entered estimates rather than catalog or vendor quotes. Duplicating a piece copies its price; deleting it removes its contribution to the subtotal. Category comes from its catalog entry, with an Other fallback.

`FloorPlan.budget?: { currency, limitCents }` stores room-level settings. A null limit means no budget, while zero is a real zero limit. Currency supports USD, EUR, GBP and INR, each with two decimal places. Changing currency relabels existing values; no conversion takes place. The dashboard suppresses monetary differences when comparison currencies differ. Tax, installation and shipping are not included.

Both fields are optional extensions to the existing version-1 project document. Old records load without a database upgrade; defaults are applied at read time. Runtime validation checks supported currency, non-negative safe integer money, and the per-amount upper bound. Decimal inputs are restricted to two places before conversion to minor units. Invalid input cannot enter history or storage.

The `set-budget` and existing `put-furniture` commands create immutable room snapshots. The editor handles undo, redo, unsaved indicators, navigation protection and explicit Save. IndexedDB stores the entire revised project atomically with the existing revision conflict check. Budget data does not use a second store, so geometry and prices cannot be saved at different revisions. Project duplication deep-clones budgets and prices.

## Derived values

The dashboard derives expense totals from current furniture, rather than storing cached totals. Category bars show each category's portion of the priced subtotal. Unpriced item counts keep incomplete estimates visible. Remaining budget is limit minus subtotal; a negative value is displayed as overspend. A zero limit is handled without division by zero.

Spatial summaries are computed in `analytics.worker.ts`, using the existing walking engine plus a footprint union estimator:

- **Floor occupancy** = occupied furniture union area / rectangular room area × 100. Centre-sampled cells test membership by inverse-rotating each sample into the item's local rectangle. Each occupied cell counts once even if furniture overlaps. Rugs are excluded. The nominal sample size is 5 cm and grows for large rooms to approximately 20,000 cells. This is an estimate: rotated boundaries and very thin shapes introduce sampling error.
- **Usable floor** = clearance-qualified walking area / room area × 100. The walking engine includes walls and furniture, expands obstacles for the configured walker width and uses a conservative 10 cm grid, automatically coarsened to its existing 60,000-cell bound.
- **Accessibility score** = largest connected clearance-qualified area / all clearance-qualified area × 100. Auto origin is used for fair comparison. This measures connectivity, not entry-door access or legal accessibility compliance. A small isolated region can score 100% while usable floor is low; read the metrics together. No valid start produces an unavailable score rather than a fabricated value.

The existing walking analysis panel remains available for custom origins, entry doors, route endpoints and detailed heatmaps. Dashboard settings are independent and session-only.

## Synchronization and worker lifecycle

The dashboard sends current and last-saved rooms with the same walker width to a dedicated worker after a 180 ms debounce. The worker returns compact summaries, not full grid arrays. Applied edits, dimensions, undo/redo and optimizer Apply trigger recalculation. Transient canvas drag previews do not trigger calculations. Budget edits update cost summaries immediately and also invalidate worker summaries conservatively.

Input changes terminate the previous worker and mark its callback cancelled. The UI associates results with the serialized room/settings key and hides old spatial values while waiting. Unmount, exceptions, message failures and a 30-second timeout release the worker. Successful completion clears the timeout. Retry is available; worker failure does not prevent budget editing or saving.

The comparison baseline is the editor's last saved room. Apply an optimizer suggestion, inspect the change in percentage points and subtotal, then undo or save. Saving updates the baseline. Comparisons are current-versus-saved, not a persistent collection of named scenarios.

## Interview walkthrough

“I kept persisted facts separate from derived analytics. Item prices use integer minor units, and room budget settings sit beside the layout so the existing immutable command history and atomic IndexedDB transaction cover both. Cost summaries are pure reductions over furniture, while spatial analysis runs off the main thread. I reused the walking engine so the dashboard and floor planner share geometry assumptions. Occupancy uses a union sample rather than summing rectangle areas, which avoids double counting collisions. Worker cancellation and result keys prevent stale metrics from being shown after an edit. Tests cover money validation, overlaps, rotations, undo/redo, storage, UI commands and asynchronous result handling.”

Tradeoffs to discuss: approximate raster geometry versus polygon union precision, conservative clearance versus optimistic free area, connectivity versus true entry access, explicit Save versus autosave, and a last-saved baseline versus named scenario snapshots. Future work could include supplier pricing, currency conversion with dated rates, non-furniture costs and persistent scenario comparisons.

## Verification

Coverage includes pure money/category calculations, zero and missing prices, duplicated/deleted costs, budget undo/redo, malformed persisted values, backward-compatible IndexedDB reads, independent project copies, overlapping and rotated footprints, dimensional changes, invalid accessibility origins, dashboard commands, disabled editing and stale-worker cleanup. The production analytics worker smoke test loads the Vite-generated bundle under Node worker threads with a browser-message adapter and checks occupancy, usable floor, connectivity and comparison output. This does not verify browser rendering.

Worker cleanup also covers input-posting failures, terminal timers and late callbacks. The former lazy-3D chunk advisory is resolved by explicit lazy runtime boundaries. See [release verification](deployment.md#verification-status-and-outstanding-release-checks) for current checks and browser limitations.
