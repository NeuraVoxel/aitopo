# Agent Note: SceneHost commits a scene only after sync succeeds

Status: implemented

## Problem

`SceneHost.load` and `apply` assigned the document and updated the camera before `TransformTree` and `ExtensionRegistry.syncDocument` finished. A frame cycle threw before the registry ran, so `getDocument()` was the new document while the previous scene stayed on the GPU. A throw mid-sync left some entities replaced and others not. Separately, `experiments/scene3d-host` calls `ThreeRenderer.resize` after `load`. Three r180 `setSize` clears the canvas, and nothing drew until the next orbit or wheel event.

## Decision

- `parseSceneDocument` and `applyScenePatch` reject a frame-parent cycle and an entity `frameId` that is neither a declared frame nor `world`. `frameId: "world"` stays valid when the frame list omits that frame, matching `TransformTree`.
- `SceneHost` builds the transform tree and checks entity frame ids before `syncCamera` or registry sync. It assigns the document only after that sync returns. If sync throws, it syncs the previous document again (camera and registry) and rethrows. `getDocument()` stays on the previous document.
- `ThreeRenderer.resize` calls `endFrame` after `setSize`, so every host that resizes the adapter redraws the current scene. `SceneHost.mount` still draws after its own resize.

See [SceneDocument wire parse](../feature/2026-12-05-scene3d-scene-document-parse.md) and [Scene3D Three adapter](../feature/2026-12-05-scene3d-three-renderer.md).

## Alternatives considered

- Roll back only the document reference — rejected; the registry may already have disposed renderables, so the document and the GPU would still disagree.
- Reject cycles only inside `TransformTree.fromFrames` — rejected; parse and patch are the earliest fail-loud sites, and the host must still refuse a hand-built document before it publishes that document.
- Draw once in `experiments/scene3d-host` after `resize` — rejected; `ResizeObserver` and any other `ThreeRenderer.resize` caller clear the same buffer.

## Consequences

- A thrown `load` or `apply` leaves the previous document and a registry synced to that document. The caller sees the original error.
- The static demo paints the loaded scene after the post-load `resize` and on later `ResizeObserver` callbacks, without waiting for a pointer event.
- A document or patch with a frame cycle or a dangling entity `frameId` fails at the protocol boundary.
