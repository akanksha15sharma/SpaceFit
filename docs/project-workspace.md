# Project workspace: interview preparation

## The data model

A project is the persistence aggregate: it has an ID, name, preferred display unit, array of rooms, schema version, revision counter, and ISO creation/update timestamps. A room has its own ID, name, template kind, width in metres, and length in metres. Room type records its starting template; it does not restrict later custom measurements. Rooms are rectangular; area is derived, not stored.

Use UUIDs for identities. Duplicating a project creates a fresh project ID and fresh IDs for every room, resets its revision, and preserves geometry. Renaming preserves identity and creation time. Template selection supplies starter measurements, all of which remain editable.

The schema version describes the stored record shape. The revision counter describes successive edits to one project. The IndexedDB database version describes storage structure. These three numbers serve different purposes; none substitutes for the others.

## Units and validation

Store physical dimensions only in metres. Convert feet with the exact factor `0.3048` when accepting input; convert from canonical metres for display. Changing a project display unit updates only its preference. The form converts its draft values when switching units and rounds them to six decimal places for a usable input; tiny sub-millimetre round-trip differences can occur when resaving a converted draft. Display values use two decimal places and are never used to overwrite existing room geometry automatically.

Names must contain 1–80 non-whitespace characters after trimming. Each side must be finite and within 0.5–100 metres. Native required/number controls provide immediate constraints, while domain validation is authoritative. Unknown IndexedDB records pass explicit runtime validation because TypeScript types do not validate stored JavaScript values. Unsupported records produce an error and remain untouched.

## Persistence flow

1. On mount, load all validated project records from the `spacefit-workspace` database, version 1, object store `projects`, key path `id`.
2. Keep drafts local to React; nothing is persisted on each keystroke.
3. Create a complete candidate record. Existing-project edits increment its revision and update its timestamp.
4. Inside one read/write transaction, read the existing record and compare its revision with the caller's expected revision. Reject mismatches rather than overwriting a newer tab's edit.
5. Write or delete and wait for `transaction.oncomplete`. Only then update the Zustand cache and close the form.
6. On failure, show an error, preserve the draft, and allow reload/retry. Reloading explicitly discards open drafts. Disable overlapping mutations while a save is pending.

Creation expects the ID to be absent. Deletion also compares revisions. This prevents a stale tab from deleting a more recently edited project. Transactions operate per project, so changing one project does not rewrite an entire workspace snapshot. There is no automatic live cross-tab subscription; a user can reload saved projects, and conflicts instruct them to do so.

## UI decisions

A project sidebar and selected-project panel separate navigation from editing. The empty state offers first-project creation. One form supports first-room creation, additional rooms, and editing. Templates and measurement units are labeled native selects. Renaming is an inline form. Project and room deletion require an explicit inline confirmation with the affected name. Error and save status remain visible. Proportional SVG outlines preserve room aspect ratios at responsive sizes; they are not furniture canvases.

## Testing strategy

Domain tests cover unit conversion, bounds, runtime validation, and independent duplication. Repository tests use fake-indexeddb, exercising transaction completion, reopening connections, stale edits/deletes, and rejected writes without replacing the latest record. UI tests exercise project creation, renaming, duplication, deletion cancellation/confirmation, editing, and rehydrating persisted data after remount.

fake-indexeddb is a standards-oriented test implementation, not a substitute for real-browser quota, private mode, eviction, or upgrade testing. Test the application in Chrome as well. Future work should add exports/backups, schema migrations when the shape changes, and browser automation in CI.

## A concise interview answer

“I modeled a project as a transaction-sized aggregate containing rooms. Geometry stays in canonical metres, while units are a presentation preference. React owns drafts; Zustand coordinates async operations and caches committed records; IndexedDB provides durable local storage. I wait for transaction completion before showing a save as successful. Revision checks inside the write transaction prevent stale-tab overwrites. Tests cover domain rules, persistence conflicts, and complete user workflows. I chose this boundary so future geometry tools can use a stable model without depending on the UI.”
