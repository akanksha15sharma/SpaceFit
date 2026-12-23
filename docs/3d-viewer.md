# 3D viewer and interview preparation

The viewer derives its scene from the current editor draft; it does not maintain a second room model. Switching views preserves editor history and selection. Inspector edits update scene descriptors, and the normal project save persists dimensions to IndexedDB.

## Coordinate system

One Three.js unit is one metre. Plan coordinates map as:

```
X = plan.x - room.widthM / 2
Y = elevation
Z = plan.y - room.lengthM / 2
rotationY = -planRotationDegrees * PI / 180
```

The floor is centred on the origin, with vertical elevation on Y. The negative rotation sign preserves clockwise plan rotation when viewed from above. Wall-local X follows its endpoint direction, local Y is elevation, and local Z is wall thickness.

Walls become solid box sections around opening intervals. Windows retain sill and header sections; doors retain headers. This creates real voids without boolean CSG operations. Existing rooms default to 2.7 m height; door/window elevations have backward-compatible defaults. Explicit room and opening heights are editable and validated. Furniture is assembled from normalized primitives scaled to its stored width, depth and height.

## Rendering

The lazy-loaded React Three Fiber canvas uses Drei OrbitControls, demand rendering, capped device pixel ratios, shared instanced geometry grouped by material, and bounded shadow resolutions. Materials use roughness/metalness shading; the oak floor uses a locally generated repeating texture. Camera-facing perimeter walls can be cut away, and a top view and camera reset are available. Door preview angles and finishes are session-only presentation settings.

Geometry conversion lives in `src/lib/scene-model.ts`; vertical defaults live in `room-elevation.ts`. Rendering lives in `features/viewer`. WebGL failure/context loss provides a route back to 2D without discarding edits.

## Snapshots and bundle boundaries

The viewer exports PNG or A4 PDF snapshots from the current camera. Rendering and copying happen synchronously before encoding, so the WebGL drawing buffer need not be permanently preserved. Context loss disables capture and offers retry/return to 2D.

Three core, renderer, Fiber and the shared canvas reconciler are independently cached chunks. The viewer imports Drei controls directly and uses native edges geometry for selection. The former approximately 980 kB viewer chunk is split; the largest JavaScript chunk is about 390 kB. The complete runtime remains larger than any one chunk. A production-manifest test checks that 2D routes do not statically load 3D modules. See [export and bundle details](exports-imports.md).

## Verification limitation

The dependencies are installed and renderer typecheck/build pass. Geometry and capture ordering have automated tests, and the production dependency graph is checked. Actual browser WebGL rendering and snapshots remain unverified: local server creation returned EPERM and Chrome exited with SIGTRAP after its crashpad socket setup was denied. The optional `npm run test:browser` harness requires a machine where Chrome can start. See [current verification](exports-imports.md#verification-and-browser-limitation).
