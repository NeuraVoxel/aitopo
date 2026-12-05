# @neuravoxel/aitopo-scene3d

Sibling workspace package to [`@neuravoxel/aitopo`](../../README.md) (Canvas2D topology / GraphDocument).

This library is the phase-1 **3D scene engine** (SceneDocument, SceneHost, renderer adapter). It is **not** the 2D Wave N WebGL backend inside the root package.

Consumers depend on the public API of this package only. **Three.js** is a private implementation dependency; types and imports from `three` are not part of the public surface.