# @neuravoxel/aitopo-scene3d

Sibling workspace package to [`@neuravoxel/aitopo`](../../README.md) (Canvas2D topology / GraphDocument).

This library is the phase-1 **3D scene engine** (SceneDocument, SceneHost, renderer adapter). It is **not** the 2D Wave N WebGL backend inside the root package.

Consumers depend on the public API of this package only. **Three.js** is a private implementation dependency; types and imports from `three` are not part of the public surface.

`ThreeRenderer` is the phase-1 WebGL adapter. Pass it to `SceneHost`. `Renderer.capabilities.picking` turns on orbit drag, wheel zoom, and hover/click picking. Pointer listeners attach to `eventTarget()` when the adapter returns a canvas. `createDefaultAssetLoader()` loads glTF URIs for `mesh` entities; a failed load emits `{ type: 'error', message }`. Built-in extensions stay headless when `gpu` is null (`NullRenderer`).