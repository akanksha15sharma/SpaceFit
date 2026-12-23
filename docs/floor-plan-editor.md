# Floor plan editor: coordinate system and architecture

## An interview walkthrough

“I separate the room document from the camera and from Konva nodes. The document stores metres, stable wall IDs, and wall-relative openings. Konva renders that document through a pixel transform. Pure editing commands validate candidate geometry before committing it into a bounded undo history. React owns the draft, while an explicit save sends the complete room through our existing revision-checked IndexedDB transaction. The viewport never changes the actual room dimensions.”

## Coordinate system

The origin `(0, 0)` is the room's north-west corner. Positive X points right and positive Y points down, matching the canvas coordinate system. Coordinates and wall thicknesses are stored in metres. Room dimensions describe distances between perimeter wall centre lines, not clear internal dimensions or usable floor area.

The viewport has a translation `(panX, panY)` in screen pixels and a scale in pixels per metre:

```text
screenX = worldX × scale + panX
screenY = worldY × scale + panY

worldX = (screenX - panX) / scale
worldY = (screenY - panY) / scale
```

A 5 m wall at 60 px/m appears 300 pixels long. Panning only changes the translation; zooming only changes the camera transform. Geometry stays untouched. The editor automatically fits the room when its measured canvas or room dimensions change. Manual zoom/pan takes control until the user presses Fit room again. Collapsing the furniture/properties panels resizes the canvas without creating document edits. Wheel zoom preserves the world point under the cursor: calculate that point with the old transform, change scale, and solve the new translation so it remains under the same screen position. Scale is bounded between 0.1 and 1,200 px/m so large rooms also fit narrow screens.

Grid snapping rounds pointer coordinates in world metres: `round(value / step) × step`. It supports 5, 10, 25, or 50 cm spacing independently of the project's display unit. Grid lines coarsen to multiples of the snap interval at distant zoom levels to limit drawing work. Numeric inspector inputs deliberately permit precise values that are off the snap grid. Imperial input and labels use the same conversion helpers as the project workspace.

Measurement labels and handle radii divide their size by scale, so they remain readable and usable in screen pixels while wall thickness remains physically scaled.

## Room document

An existing `Room` gains an optional `layout` field:

```ts
interface FloorPlan {
  version: 1;
  boundaryThicknessM: number;
  partitions: Wall[];
  openings: Opening[];
}
interface Wall {
  id: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
  thicknessM: number;
}
interface Opening {
  id: string;
  wallId: string;
  kind: 'door' | 'window';
  offsetM: number;
  widthM: number;
  hinge: 'start' | 'end';
}
```

The four perimeter walls are derived from room width and length and use stable IDs `north`, `east`, `south`, and `west`. Their directions run clockwise. Interior partitions store independent endpoints, including diagonal walls. This avoids separately storing perimeter corners that could disagree with room dimensions.

An opening's offset is measured from its attached wall's start, along that wall's direction. To place it, normalize the wall vector and multiply it by the offset. To drag it, project the pointer onto the wall vector, snap the resulting distance, and clamp it into the available wall length. Wall segments are split around openings, leaving actual visual gaps. Windows use parallel lines; doors show a hinged leaf and a quarter-circle swing guide. Hinge editing switches the pivot between the start and end of the opening. The swing side follows the wall's local positive Y; arbitrary swing-side selection is not implemented.

## Editing rules

All changes go through `editPlan` in `src/lib/floor-plan.ts`. Commands support room resizing, perimeter thickness, partition insertion/replacement/removal, and opening insertion/replacement/removal. They clone the draft, apply one change, validate the complete result, and return a new room. A rejected operation leaves the previous document untouched and shows an error.

The checks require finite room dimensions within existing bounds, wall thickness between 0.05 and 0.5 m, partition endpoints inside the room with at least 0.2 m length, unique IDs within each collection, and openings at least 0.2 m wide that fit their wall without overlapping another opening on that same wall. A small numeric tolerance handles floating-point boundary comparisons. Limits of 100 partitions and 200 openings keep individual documents bounded.

The perimeter remains rectangular. Change dimensions numerically, or select the east/south wall and drag its resize handle. North/west stay anchored at the origin. Resizing rejects layouts that would exclude a partition or opening; it does not silently remove or rescale geometry. Deleting an interior partition also removes its attached openings and can be undone. Partition endpoints can be dragged or edited numerically. The object list and inspector provide DOM-based access to walls and openings, including keyboard-accessible creation controls.

There is no polygon perimeter editing, automatic intersection joining, door swing collision analysis, structural assessment, or building-code validation. These are explicit scope boundaries rather than hidden inferred geometry.

## Rendering and state boundaries

- `lib/floor-plan.ts`: renderer-independent geometry, validation, commands, transforms, and bounded history.
- `features/editor/floor-plan-editor.tsx`: saved-room lookup, draft/history state, selection, tools, camera, navigation protection, and saving.
- `features/editor/plan-canvas.tsx`: React Konva scene graph, pointer projection, wall/opening rendering, handles, adaptive grid, and measurements.
- `features/editor/inspector.tsx`: labeled native controls for precise edits.
- Existing project model/repository/store: validation and durable saves, shared with project management.

History retains up to 50 committed edits. Undo and redo operate on complete room snapshots; a new edit discards the redo branch. Drag-end is one edit, not hundreds of pointer-move entries. This simple strategy suits bounded room documents; large documents could later use inverse commands or structural sharing. Selection and camera changes are not undo entries and are not saved geometry.

Konva nodes temporarily move while dragging. At drag end the handler explicitly positions the node at the accepted snapped result or returns it to its old position on rejection. This accounts for React Konva's default behavior of only updating changed props. See the official [drag handling](https://konvajs.org/docs/react/Drag_And_Drop.html) and [pointer-relative zoom](https://konvajs.org/docs/sandbox/Zooming_Relative_To_Pointer.html) examples.

## IndexedDB compatibility and persistence

Legacy rooms without `layout` open as an empty rectangular plan derived from their existing dimensions. The layout is added only when saving an edit. This is an additive optional field; database structure and project schema version remain at 1. The nested layout carries its own version. Existing records with an invalid or unknown layout version are rejected rather than overwritten.

Saving increments the project revision and replaces only the edited room in that project's snapshot. IndexedDB compares the expected revision and writes in the same transaction. The UI marks the draft saved only after transaction completion. A stale-tab conflict preserves the draft and instructs the user to reopen the current saved room. No automatic conflict merge is attempted. Layout changes, room dimensions, and timestamps commit together. Project duplication deep-copies nested layout objects; their wall IDs remain local to the copied room.

The room form also validates and preserves an existing layout when dimensions change outside the editor. Unsafe resizing is rejected there too. Leaving with an unsaved draft opens a route-navigation confirmation; browser refresh/close uses the standard before-unload prompt. Saving is explicit, not automatic. There is no cloud sync or backup.

## Testing and verification limits

Geometry tests cover transform inversion, anchored zoom, fitting, snapping, projection, wall gaps, valid and rejected commands, overlapping openings, bounds, cascading removal, and history branches. IndexedDB tests cover legacy rooms, nested layout persistence, stale revision conflicts, deep copies, and invalid saved geometry. Inspector integration tests cover dimensions, openings, partition editing, undo/redo, saves, missing rooms, and discarded drafts.

The inspector tests mock the canvas boundary intentionally; jsdom does not provide real canvas pointer/hit-testing behavior. They do not prove Konva rendering or drag interactions. Real-browser review is required for canvas hit areas, touch panning, actual drag sequences, focus behavior, and responsive appearance.

## Furniture extension

Floor plans now optionally contain furniture instances. These share the existing command, history, validation, and IndexedDB save boundaries. See [the furniture system](furniture-system.md) for the complete model and the latest README for validation status.
