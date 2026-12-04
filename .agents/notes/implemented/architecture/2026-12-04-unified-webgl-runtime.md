# Agent Note: Unified WebGL runtime + vertical install packs

Status: implemented

## Problem

Dual-mode product direction is locked: one WebGL backend with orthographic ↔ perspective projection; Canvas2D stays for 2D-only hosts ([feasibility bounds](2026-12-04-dual-render-feasibility-bounds.md)). Without a Runtime shape and vertical-pack contract, datacenter / ADAS / robotics hosts deepen Canvas2D↔WebGL mixes, fork a second Network, or push domain types into `GraphDocument`.

## Decision

**One repository and one `Network` / Protocol management surface.** Paint pipelines split by host class. **One npm package, two export entries.** Business grows via **vertical `install*` packs**.

### Shared management

- `GraphDocument` / `GraphPatch` / invert / schema
- `Network` session API: load, apply, selection, events, history boundary
- Logical `GraphScene`
- `PresentationRegistry` + `install*(network)` (`registerByKind` / `setDefaultByKind`)

### Paint pipelines

| Host class | Pipeline |
|------------|----------|
| **2D-only** | ViewSet + DirtyAccumulator + Canvas2DRenderer |
| **Dual-mode** | `NetworkOptions.createWebGLRuntime` → **WebGLRuntime** (SceneSync + CameraRig + Pick); `setRenderMode` switches ortho ↔ perspective only |

Transitional `createWebGLRenderer` Canvas2D↔WebGL swap remains available when Runtime is omitted ([Presenter stack](2026-12-04-render-mode-presenter-stack.md)).

### WebGLRuntime (shipped seam)

- Module: `src/render/webgl/runtime/` exported from `@neuravoxel/aitopo/webgl`
- **SceneSync** — document → stable meshes by id; `updatePose` hot path
- **CameraRig** — ortho ↔ perspective; session `camera3`
- **PickAdapter** — ray / stub hit → document id
- **createRuntimeRendererBridge** — minimal `Renderer` when no full WebGLRenderer paint path
- Network: `getWebGLRuntime()`, load syncs Runtime; `setCamera3` forwards to Runtime

### PresentationRegistry

- Kind-primary: `registerByKind` / `setDefaultByKind` / `unregisterByKind`
- Mode-scoped `register` / `setDefault` kept for transitional demos
- Resolve: kind override → mode override → kind default → mode default → placeholder
- `installGeometricWebglDefaults` when `createWebGLRuntime` is passed

### Vertical packs

- ADAS exemplar: `demo/lib/install-adas.ts` + catalog samples under `demo/samples/webgl/` (`webgl-adas`, etc.)
- Progressive WebGL curriculum: Elements → Projection → Verticals → Flows (sidebar group **WebGL**)
- Engine never imports vertical packs

### Distribution

- `@neuravoxel/aitopo` + `./webgl`; `three` optional peer
- No second npm name / mandatory dual IIFE

### Implementation plan

[`.agents/plans/2026-12-04-unified-webgl-runtime.md`](../../../plans/2026-12-04-unified-webgl-runtime.md)

## Alternatives considered

- **Long-term dual-mode = swap Canvas2D and WebGL paint backends:** rejected — two hit/lifecycle stacks; ortho covers “2D” on WebGL.
- **Force WebGL through ViewSet dirty-rect:** rejected — SceneSync is the WebGL invalidate model.
- **Fork a second Network / document stack:** rejected — doubles session/edit/vertical-pack cost.
- **Two npm packages or mandatory dual build artifacts:** rejected — single package + `./webgl`.
- **Retire Canvas2D entirely:** rejected — 2D-only hosts keep dirty-rect without `three`.
- **Promote Rack/Vehicle/Robot to protocol types:** rejected — vertical kinds + Presenters.

## Consequences

- Dual-mode hosts pass `createWebGLRuntime` (and typically `createWebGLRenderer` for full GL paint).
- Pure 2D hosts omit Runtime; Canvas2D path and performance Waves unchanged.
- Registry dual-read keeps old mode-scoped installs working during migration.
- Official progressive catalog: `demo/samples/webgl/` (sidebar **WebGL**); datacenter/robot stubs until vertical packs deepen.
- Orthogonal to [performance Wave N](../../proposed/architecture/2026-09-11-performance-roadmap.md).
- Full Presenter-driven SceneSync paint (replacing WebGLRenderer.draw*) and Path extrusion remain follow-ups.

## Testing

- `pnpm exec vitest run --config vitest.config.ts tests/webgl-runtime.spec.ts tests/scene-sync-pose.spec.ts tests/presentation-registry-kind.spec.ts tests/render-mode.spec.ts tests/webgl-hit.spec.ts tests/install-adas.spec.ts tests/presentation-registry.spec.ts`
- `pnpm run typecheck`
- `pnpm run doc-sync`
