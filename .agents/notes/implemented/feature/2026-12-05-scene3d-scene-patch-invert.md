# Agent Note: SceneDocument patch apply and invert in aitopo-scene3d

Status: implemented

## Problem

Scene3d editors and undo stacks need immutable, validated batch mutations on `SceneDocument`, mirroring root `GraphPatch` habits without importing root `src/`.

## Decision

- `scenePatchSchema` in `packages/scene3d/src/protocol/schema.ts` validates ops: `addEntity`, `updateEntity`, `removeEntity`, `upsertFrame`, `removeFrame`, `setCamera`, `setLayer`.
- `applyScenePatch` validates then applies via `structuredClone`; `updateEntity` replaces `params`/`data` objects when present; missing entity/frame ids throw before write; after apply, the frame parent graph is re-checked (including cycles) and each entity `frameId` must be a listed frame or `world`.
- `invertSceneOp` / `invertScenePatch` walk forward ops in order and emit reverse inverse list; `setCamera` and new `setLayer` inverts return `[]` when no prior snapshot exists.
- Exported from `packages/scene3d/src/protocol/index.ts` (not root `src/`).

## Alternatives considered

- Import root `applyPatch` / `invertPatch` — rejected; scene wire contract is separate.
- Deep-merge entity `params` — rejected; shallow replace matches 2D param bags and Task 3 tests.

## Consequences

- Host undo can round-trip entity add/remove; camera/layer undo may be partial until a clear op exists.
- Transform tree / `SceneHost` (later tasks) should mutate only through `applyScenePatch`.