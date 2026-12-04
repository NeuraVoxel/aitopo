# Agent Note: Dual render mode with Presenter mapping (2D / 3D)

Status: implemented

## Problem

aitopo is a Canvas2D topology engine (`GraphDocument` / Patch / Scene / Views / `Renderer`). Product direction needs the same topology vocabulary — Node, Edge, Group, SubNetwork — under a three-layer stack (geometry → topology middle → business such as ADAS), with the ability to **switch 2D and 3D presentation on one document**. Forcing 3D to speak only `Node`, or forking a second Scene3D document, either blocks ADAS-shaped visuals (Cube, vehicle mesh, lane ribbon) or doubles authoring cost. The original design reserved an injectable `Renderer` and a later WebGL path ([design](../../../../docs/2026-09-07-aitopo-design.md); [performance roadmap Wave N](../../proposed/architecture/2026-09-11-performance-roadmap.md)), but that Wave N target is **throughput for large 2D graphs**, not a dimensional mode switch or a business Presenter registry.

## Decision

Ship **one `GraphDocument` as source of truth** with **`Network.setRenderMode('2d' | '3d')`**, a **`PresentationRegistry`** (geometric defaults + business `type`/`kind` overrides), additive **`pose` / `size3` / `camera3`**, WebGL via optional peer **`three`** behind `src/render/webgl/` (package export `./webgl`), and an ADAS `install*` exemplar under `demo/lib/install-adas.ts` (WebGL catalog samples).

### Layer stack

```
Business (ADAS / …)     kind, theme, assets, install(network), factories
        │
Middle (aitopo)         GraphDocument / Patch / Event / Scene / Logical Views
                        PresentationRegistry + Network.setRenderMode
        │
Geometry backends       Canvas2DRenderer  |  WebGLRenderer (Cube / line / band)
```

- Protocol Presenter keys: node → `type`; edge → `kind ?? 'edge'`; group → `kind ?? 'group'`.
- Cube / Tube names stay in Presenter / WebGL modules — not protocol peers of `GraphNode`.
- `createWebGLRenderer` is injected (`NetworkOptions`); Network never statically imports `three`.
- 3D pick: `hitTestScreen3d` on the WebGL renderer (fail loud if missing).
- Pose sync: patch `pose` mirrors `x/y`; patch `x/y` updates existing `pose.x/y`; `pose: null` clears.
- Orbit: `OrbitCameraInteraction` + session `getCamera3` / `setCamera3` (doc `camera3` seeds on load).
- ADAS: `demo/lib/install-adas.ts` `installAdas(network)` registers vehicle/lane overrides (WebGL demo group).

### Implementation plan

[`.agents/plans/2026-12-04-render-mode-presenter-stack.md`](../../../plans/2026-12-04-render-mode-presenter-stack.md)

## Alternatives considered

- **Same document, dual Renderer only (every Node draws as a box in 3D):** rejected — lowest switch cost, but ADAS kinds cannot escape Node vocabulary without stuffing meshes into `data`.
- **Dual documents (TopoDoc + Scene3DDoc) with sync:** rejected — contradicts “one data plane” and maximizes authoring/mapping cost.
- **Force 3D API to use Node names only:** rejected — visual layer may use Cube (etc.) with stable id/kind mapping.
- **Geometric-only Presenters (no business overrides):** rejected — insufficient for ADAS; shipped strategy is geometric default **plus** business override (C).
- **Semantic-only Presenters (no geometric fallback):** rejected — blank canvas without `install*` breaks mode switch demos.
- **Treat this as performance Wave N:** rejected — different problem (dimensional presentation vs 2D throughput); cross-link instead of superseding the roadmap.

## Consequences

- Hosts that want 3D pass `createWebGLRenderer` from `@neuravoxel/aitopo/webgl` (or `src/render/webgl`) and optional `three` peer.
- 2D paint path is unchanged (ViewSet → Canvas2DRenderer); Presenter slots are live for registration and 3D resolve.
- Auto-swapping PanZoom ↔ Orbit on mode change is host-composed for now (`OrbitCameraInteraction` is exported).
- Path / ShapeNode 3D draw is deferred (no-op in WebGLRenderer v1).
- Orthogonal to Canvas2D performance Waves J–M / Wave N.
- Progressive WebGL samples live under `demo/samples/webgl/`; the old `experiments/adas-presenters/` spike is a README pointer only.
- Product shape, protocol/Presenter hard line, 3D fidelity tiers (G/B/E), and the dual-mode backend target (unified WebGL + projection; Canvas2D only for 2D-only hosts) are locked in [feasibility and bounds](2026-12-04-dual-render-feasibility-bounds.md). The Canvas2DRenderer ↔ WebGLRenderer swap in this note is **transitional** for dual-mode hosts; target Runtime is [unified WebGL runtime](2026-12-04-unified-webgl-runtime.md).

## Testing

- `pnpm exec vitest run --config vitest.config.ts tests/graph-pose.spec.ts tests/presentation-registry.spec.ts tests/render-mode.spec.ts tests/webgl-renderer.spec.ts tests/webgl-hit.spec.ts tests/move-node-pose.spec.ts tests/install-adas.spec.ts`
- `pnpm run typecheck`
- `pnpm run doc-sync`
