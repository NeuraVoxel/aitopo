# Agent Note: Scene3D Three adapter stays off the public type surface

Status: implemented

## Problem

`SceneHost` needs a WebGL viewport, orbit camera, and hover/click selection. Extensions and package consumers must not take a dependency on Three.js types. Checking `instanceof` against the concrete renderer would couple the host to one adapter.

## Decision

- Only modules under `packages/scene3d/src/render/three/` import `three`. The public entry exports `ThreeRenderer`, `createDefaultAssetLoader()`, and `AssetLoader`. Their signatures use `unknown`, `SceneCamera`, and DOM types.
- `Renderer.capabilities.picking === true` is the signal `SceneHost` uses to attach orbit drag, wheel zoom, and hover/click. The adapter also provides `gpu`, `syncCamera`, `pickAt`, and `eventTarget`.
- `resize` applies the viewport and then calls `endFrame`. Three's `setSize` clears the drawing buffer, so a resize after `load` still shows the current scene.
- Orbit math in `packages/scene3d/src/host/camera-orbit.ts` does not use WebGL. It returns a serializable `SceneCamera`. Pointer +x decreases azimuth; pointer up raises elevation; wheel `deltaY` > 0 increases radius.
- The adapter returns nearest entity ids. `firstPickableHit` drops a hit when the entity or its layer has `visible === false` or `pickable === false`.
- A mesh `params.uri` calls `AssetLoader.loadGltf`. Failure emits `{ type: 'error', message, cause? }` and does not throw out of `load`. When `gpu` is null, mesh, axes, and instances stay stubs.
- `GroupExtension` does not create a GPU object. Child placement uses `TransformTree` world poses.

See [Scene3D engine library](../architecture/2026-12-05-scene3d-engine-library.md).

## Alternatives considered

- `instanceof ThreeRenderer` inside `SceneHost` — rejected; the host would name the adapter, and tests could not fake picking.
- Importing `three` from mesh, axes, or instances — rejected; declaration emit would publish Three types from those modules.
- Numeric `pickId` as the only hit token — rejected on the Three path; the adapter maps object identity to an entity id, and the host still applies visibility. `Renderable.pickId` remains for other adapters.

## Consequences

- Headless tests keep `NullRenderer`. The WebGL mount test skips when `WebGLRenderingContext` is missing or canvas `getContext('webgl')` fails.
- Another adapter gets the same pointer behavior only when `capabilities.picking` is true and it implements `pickAt`, `syncCamera`, and optionally `eventTarget`.
- A successful glTF load draws on a later frame. Importing `SceneHost` evaluates the Three helper modules, because the built-in extensions import them statically and branch at runtime on `gpu`.
- `lib/index.d.ts` does not import `three`. `ThreeRenderer`'s declaration lists private fields without Three types.
