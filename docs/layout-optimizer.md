# Automatic layout optimization

The optimizer runs a bounded, seeded stochastic hill-climbing search in a dedicated Web Worker. Each mutation moves or rotates one unlocked furniture item. It combines local perturbations, SAT separation-vector repair moves, room-wide samples, and periodic restarts from the original arrangement. Geometry is snapped, clamped and validated before evaluation. Candidate signatures remove near-duplicates, and the returned shortlist requires spatial diversity.

## Objectives

The default weighted score combines collision quality (50%), clearance-qualified floor area (20%), and connected walking access (30%). Priority presets redistribute the latter weights. Collision quality is `1 / (1 + hard conflicts + 0.1 × advisory conflicts)`. Space is conservative clearance-qualified floor divided by room area. Access is reachable floor divided by qualified floor, using the largest clear region as origin. This is not proof of access through an entry door.

Ordinary unoccupied floor area cannot grow simply by rearranging fixed-size, nonoverlapping furniture. The space objective therefore measures usable clearance-qualified area, rather than claiming to create physical floor area. The walking scorer uses a coarse 15 cm grid to bound optimization cost; shortlisted layouts should be checked with finer walking analysis.

Search acceptance prioritizes fewer hard conflicts; extra hard conflicts relative to the original are rejected. Returned alternatives must improve the weighted baseline score. Ranking is by that weighted score, with deterministic ties. This is a heuristic, not exhaustive search or a guarantee of feasibility/global optimality. An infeasible room can yield no improved alternatives.

## Locks, state, and persistence

Furniture has an optional boolean `locked` field. Legacy records remain valid. The inspector toggles optimization locking through the existing command/history system; normal manual editing is still allowed. Search preserves every property of locked pieces and changes only position/rotation of unlocked pieces. Dimensions, names, IDs, colours, and room architecture are retained.

The optimizer receives a snapshot and never mutates the editor. Edits terminate obsolete worker jobs, and request IDs/input keys prevent stale results from applying. Users can cancel; timeouts and worker failures leave the room unchanged. Ranked cards show the original and proposed furniture footprints, metrics, and an Apply button.

Apply rechecks identities and locks, then commits all furniture positions as one room command. Undo restores the entire prior layout. The existing Save floor plan action persists the applied room through revision-checked IndexedDB. Previews and scores are not saved.

## Interview explanation

“I use multi-objective scoring with bounded stochastic search rather than pretending that a simple interior layout problem has one exact optimum. Hard-conflict guards protect against an attractive space score masking worse overlaps. Random seeds make results reproducible, restarts reduce local-minimum trapping, and diversity filtering makes alternatives useful. Worker isolation and stale-result guards protect editing responsiveness. Applying a candidate uses the same immutable command boundary as manual changes, so history and persistence remain consistent.”

Search is capped at 150 mutations and 40 pieces; the default is 60 mutations. Scoring reruns SAT diagnostics and conservative walking analysis, making it the expensive portion. Future improvements include cached obstacle grids, wall-aware placement proposals, user-selected entry objectives, Pareto-front presentation, and larger beam searches after profiling.

Tests cover determinism, ranking, input immutability, locked positions, invalid candidates, and one-step undo. The emitted optimizer worker also has a production-bundle smoke test, and UI tests cover posting-failure cleanup. The 3D runtime uses bounded lazy chunks rather than one oversized viewer chunk. See [release verification](deployment.md#verification-status-and-outstanding-release-checks) for current results and browser limitations.
