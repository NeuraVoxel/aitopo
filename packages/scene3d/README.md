# @neuravoxel/aitopo-scene3d

Sibling workspace package to [`@neuravoxel/aitopo`](../../README.md) (Canvas2D topology / GraphDocument).

This library is the phase-1 **3D scene engine** (`SceneDocument`, `SceneHost`, renderer adapter). It is **not** the 2D Wave N WebGL backend inside the root package. Architecture: [Agent Note](../../.agents/notes/implemented/architecture/2026-12-05-scene3d-engine-library.md).

## Public API

Consumers depend on this package entry only. **Three.js** is a private implementation dependency under `src/render/three/`; do not `import 'three'` from app code.

| Area | Exports |
|---|---|
| Document | `parseSceneDocument`, `sceneDocumentSchema`, types; `applyScenePatch`, `invertScenePatch`, `invertSceneOp`, `ScenePatch` |
| Host | `SceneHost`, `SceneHostOptions`, `SceneHostEvent` (`selectionChanged` \| `hoverChanged` \| `cameraChanged` \| `error`) |
| Render | `Renderer`, `NullRenderer`, `ThreeRenderer`, `createDefaultAssetLoader`, `AssetLoader` |
| Projection | `MessageProjection`, `MessageEvent`, `NoopMessageProjection` |

`SceneHost` registers built-in kinds (`group`, `mesh`, `instances`, `axes`) by default. Pass `renderer: new ThreeRenderer()` for WebGL; omit for headless `NullRenderer` (tests).

`ThreeRenderer` enables orbit drag, wheel zoom, and hover/click picking when `capabilities.picking` is true. Pointer listeners attach to `eventTarget()` when the adapter exposes a canvas. glTF loads for `mesh` entities use `createDefaultAssetLoader()`; failures emit `{ type: 'error', message }`. `getPerfSnapshot()` returns the last frame’s draw/triangle/memory counters for host HUDs (FPS still requires the host’s own paint loop).

## Demo

[`experiments/scene3d-host`](../../experiments/scene3d-host) loads a static `scene.json` through `SceneHost` (not Studio).

## Build

From repo root: `pnpm --filter @neuravoxel/aitopo-scene3d build` (emit to `lib/`). Run `test` and `typecheck` via the package scripts.