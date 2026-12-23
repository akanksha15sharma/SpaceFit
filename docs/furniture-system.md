# Furniture catalog and placement: interview preparation

## A concise explanation

“I extended the room document rather than creating a second furniture state store. Catalog entries are dimensioned presets; a placed piece is an independent snapshot with a UUID, centre position, footprint, height, colour, name, and rotation. The canvas converts gestures into the same validated commands used by the numeric inspector. Furniture changes therefore share undo/redo and the existing revision-checked IndexedDB save flow with wall edits.”

## User workflow

Open a saved room's floor plan. The Furniture library contains 15 representative pieces across Living, Bedroom, Dining, Office, Storage, and Decor. Search by name or filter by category. Dimensions show width × depth in the project's display unit; they are planning examples, not manufacturer specifications.

Drag a card onto the canvas, or use **Add to room** to place it at the room centre. The latter works with keyboard and touch interactions that do not support native HTML drag-and-drop. Select a piece on the plan or in the Objects list. Drag its body to move it, use its lower-right handle to resize, or drag its round handle to rotate. The inspector also supports exact dimensions, centre coordinates, rotation, name, colour, duplication, and deletion.

Apply numeric properties before saving the plan. An invalid apply preserves the property inputs for correction while the last valid room document remains unchanged. **Save floor plan** persists the applied document, not unsubmitted property inputs. Drag and transform changes commit at drag end; they create one history entry each. Undo is also available after deleting furniture.

When the canvas is focused, arrow keys move selected furniture, `R` rotates it by 90°, and Delete/Backspace removes it. These handlers are scoped to the focusable canvas container, so typing in inspector inputs does not trigger them. With snapping enabled, moves use the selected grid spacing and the rotation handle snaps to 15°. Numeric rotation allows arbitrary angles.

## Model and compatibility

```ts
interface FurnitureItem {
  id: string;
  catalogId: string;
  name: string;
  kind: FurnitureKind;
  xM: number;
  yM: number;
  widthM: number;
  depthM: number;
  heightM: number;
  rotationDeg: number;
  color: string;
}
```

The catalog holds starting dimensions and visual kinds. Placement copies these properties into a room instance, so resizing a piece never mutates its catalog preset or another instance. Persisting those values also prevents future catalog updates from silently changing saved rooms. A catalog ID records provenance; saved rendering uses the instance's kind and dimensions and does not require a live catalog lookup.

`FloorPlan.furniture` is an optional array for compatibility with existing saved layouts. Missing arrays render as empty. New plans include an empty array. Project schema, layout version, and IndexedDB database version remain at 1 because this is an additive optional field and the object store has not changed. Unknown or invalid present furniture data is rejected by the same runtime validation boundary as walls and openings. A room is limited to 200 pieces.

Dimensions and positions are metres. Width/depth must be 0.1–10 m; height must be 0.01–5 m to accommodate thin rugs as well as tall storage. Height is metadata in this 2D view. Names, IDs, colours, angles, and finite numbers are also validated. Rotation is normalized into `[0, 360)`. Furniture IDs are scoped within a room; project duplication deep-copies the room document so subsequent edits remain independent.

## Placement and rotated bounds

The pivot is the furniture centre, not its upper-left corner. Local corner coordinates are `(±width/2, ±depth/2)`. For angle θ:

```text
worldX = centreX + localX × cos(θ) - localY × sin(θ)
worldY = centreY + localX × sin(θ) + localY × cos(θ)
```

This matches Konva's clockwise-positive rotation in a coordinate system where Y points down. Bounds checks inspect all four rotated corners rather than only the centre or unrotated dimensions.

To clamp a placed or dragged item into the rectangular room, calculate its axis-aligned half extents:

```text
halfX = (|cos(θ)| × width + |sin(θ)| × depth) / 2
halfY = (|sin(θ)| × width + |cos(θ)| × depth) / 2
```

The permitted centre range becomes `[halfX, roomWidth - halfX]` and `[halfY, roomLength - halfY]`. Snap the target centre first, then clamp it. Keeping the footprint inside the room takes precedence over exact grid alignment at an edge. An item that is too large is rejected instead of silently scaled down.

Numeric edits and rotations retain their requested centre; they are rejected if the rotated footprint would leave the room. Resizing the room also validates existing furniture, preventing a smaller room from silently clipping it.

## Drag-and-drop and resizing

Native HTML drag-and-drop crosses a DOM/canvas boundary. A catalog card supplies its ID under a custom MIME type. The drop handler accepts only known catalog IDs, subtracts the canvas container's browser offset, then removes camera pan and scale:

```text
worldX = (clientX - containerLeft - panX) / pixelsPerMetre
worldY = (clientY - containerTop - panY) / pixelsPerMetre
```

This uses CSS pixels; Konva handles the device pixel ratio. Placement remains correct after zooming and panning. Unknown payloads are ignored and mutation controls are disabled during a save.

Placed furniture uses a centre-positioned Konva Group with dimensioned silhouettes. Rugs render below other furniture. The resize handle projects its world displacement back into the piece's rotated local axes, doubles the local coordinates to produce width/depth, and optionally snaps those dimensions. The centre stays fixed and crossing through it is rejected rather than flipping the object. The canvas does not persist Konva `scaleX` or `scaleY`; dimensions are explicit domain values.

The rotation handle computes `atan2(dy, dx) + 90°` because its zero-angle location is above the centre. Rejected gestures return their handle/node to the previous valid geometry. Drag position is explicitly reset to the accepted snapped result because React Konva's default mode only reapplies props that changed.

## Commands, history, and persistence

`put-furniture` and `delete-furniture` extend `editPlan`. They clone the room layout, apply the operation, validate the full document, and return a new room. Add, move, resize, rotate, property edits, duplicate, and delete all use this path. Duplication creates a new UUID and tries a small grid-sized offset; boundary clamping can leave the copy overlapping its source.

The editor's existing 50-entry room snapshot history now includes furniture and geometry together. Undoing a furniture move does not discard an earlier wall edit. A new command after undo clears the redo branch. Selection and viewport changes remain ephemeral and do not create document history entries.

Explicit save replaces the edited room inside its project and increments the project revision. The IndexedDB transaction checks the expected revision before writing. Success is shown only after transaction completion. Stale or invalid writes preserve the previous saved record and the local draft. No additional database or asynchronous furniture store is needed.

```mermaid
flowchart LR
  Catalog --> Candidate
  Canvas --> Candidate
  Inspector --> Candidate
  Candidate --> Command[Validated editPlan command]
  Command --> History[Room draft and undo history]
  History --> Save[Explicit save]
  Save --> Store[Project store]
  Store --> DB[Revision-checked IndexedDB transaction]
```

## Source boundaries

- `src/lib/furniture.ts`: catalog, instance types, transforms, bounds, creation, duplication, and resize mathematics.
- `src/lib/floor-plan.ts`: furniture commands and full document validation alongside existing walls/openings.
- `furniture-catalog.tsx`: category/search UI and native drag payloads.
- `furniture-node.tsx`: Konva silhouettes and pointer gestures.
- `furniture-inspector.tsx`: precise property edits and item actions.
- `plan-canvas.tsx`: drop coordinate conversion, rendering order, selection, and scoped keyboard controls.
- `floor-plan-editor.tsx`: orchestration, common history, and persistence.

The only dependency from furniture geometry back to floor-plan types is a TypeScript type-only import. Domain helpers do not depend on React, Konva, Zustand, or IndexedDB.

## Testing and limits

Tests cover all catalog presets, independent identities, arbitrary rotated corners, edge clamping, snapping, drop coordinates, local-axis resizing, invalid input, bounds, duplicate limits, room shrinking, mixed undo/redo, and intentional overlap. Repository tests exercise saved furniture properties, legacy layouts, deletion, independent project copies, rejected writes, and stale revision protection. UI tests cover search/category filtering, exact edits, rotation, duplication, deletion, undo, and saves. DOM boundary tests exercise actual drop events and keyboard dispatch while mocking Konva drawing.

Furniture overlap is deliberately permitted: rugs under tables and chairs around desks require it. The newer collision engine now reports furniture overlap, wall intersections, door obstruction, and insufficient pairwise furniture gaps. See [collision checks](collision-engine.md). It remains advisory and does not perform whole-room walkability or room-height analysis. Browser rendering and physical Konva drag/transform hit testing still require browser review; jsdom tests and a successful build do not establish visual correctness.
