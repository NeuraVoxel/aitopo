# Agent Note: Scene3D engine library (Approach C)

Status: implemented

## Problem

Business hosts need a 3D scene engine for digital data centers, ADAS visualization, and similar products (twaver 3D / Hightopo class), with a path to a Foxglove-like Studio (Player, channels, multi-panel layout). Today's aitopo is a Canvas2D topology engine: `GraphDocument` / Patch / Events, `Network`, and a pluggable 2D `Renderer`. Forcing mesh, transform trees, and timed message projection into that document would break the 2D contract. Hosts also lack a deep, embeddable 3D library surface that hides the WebGL stack and reserves a message→renderable seam for a later Studio without shipping Player/WS in the first cut.

## Decision

The repo ships a **sibling engine library** (Approach C): neutral scene graph first; Three.js behind a renderer adapter under `packages/scene3d/src/render/three/`; Foxglove-style extensions; Studio and vertical packs remain future work. The root [`src/`](../../../../src/) package does **not** extend `GraphDocument` or replace the 2D `Network` path. This library is **not** Wave N of the [2D performance roadmap](../../proposed/architecture/2026-09-11-performance-roadmap.md) (WebGL for topology graphs); that roadmap stays the Canvas2D scale plan for Topo2D.

### Package boundary and public API

- Package: `packages/scene3d` published as `@neuravoxel/aitopo-scene3d`.
- Wire protocol details: [SceneDocument parse](../feature/2026-12-05-scene3d-scene-document-parse.md), [patch apply/invert](../feature/2026-12-05-scene3d-scene-patch-invert.md); Three adapter: [three-renderer feature note](../feature/2026-12-05-scene3d-three-renderer.md).
- Static demo host: `experiments/scene3d-host` (Vite, not Studio).

| Decision | Choice |
|---|---|
| Phase-1 deliverable | Engine library (`SceneHost` + document/patch + extensions + renderer adapter) |
| End state | Foxglove-like Studio; 3D panel mounts this engine |
| First vertical | Neutral scene graph (`group` / `mesh` / `instances` / `axes`); DC and ADAS as later extensions |
| Relation to Canvas2D | Sibling engines; shared design habits only |
| Render backend | Three.js as first adapter; no `three` types on the public API |

```ts
const host = new SceneHost({ renderer: new ThreeRenderer() })
host.mount(el)
host.load(parseSceneDocument(json))
host.apply(patch)
host.setCamera(modeOrPose)
host.on(event => { /* selectionChanged | hoverChanged | cameraChanged | error */ })
host.destroy()
```

`SceneHost` defaults to built-in extensions (`GroupExtension`, `AxesExtension`, `MeshExtension`, `InstancesExtension`) and `NullRenderer` until callers pass `ThreeRenderer`. Phase-1 public API excludes Player, WebSocket, MCAP, topic subscribe, business kinds (rack, lane, point cloud), Three.js on the package entry, and auto-sync with `GraphDocument`.

Internal flow: `SceneDocument` + `applyScenePatch` → transform tree → extension registry → `Renderer` adapter → interaction.

### SceneDocument / Patch

Independent document (not `GraphDocument`):

- `frames` — transform tree; default root `world`
- `layers` — visibility / pickability switches
- `entities` — `{ id, kind, frameId?, layerId?, pose?, visible?, pickable?, params?, data? }`
- `camera?` — declarative camera snapshot
- `meta?` — title, units (`m` default)

Built-in `kind` values: `group`, `mesh`, `instances`, `axes`. Unknown kinds are ignored by core and claimed only by registered extensions. `params` is kind-owned; `data` is an opaque business bag the renderer never reads.

Patch ops (batch + invertible): `addEntity` / `updateEntity` / `removeEntity`; `upsertFrame` / `removeFrame`; `setCamera`; `setLayer`. Public API: `applyScenePatch`, `invertScenePatch`, `invertSceneOp`.

Two write paths into the same document:

1. Declarative — `load` / `apply` (editors, static layouts).
2. Projection (reserved) — `MessageProjection` maps `{ topic, schema, message }` → ops; phase 1 ships `NoopMessageProjection` only.

Pose on the wire: `position` + `orientation` (quaternion); Euler is not a second wire form.

### Extension / Renderable / Three adapter

Foxglove ThreeDeeRender-style split: core owns the frame loop, document, picking arbitration, and camera; **extensions** own kind-specific GPU objects.

```text
SceneHost
  ├─ Document + TransformTree
  ├─ Extension[]  ──claims kind(s)──► Renderable map
  ├─ Renderer (ThreeRenderer adapter)
  └─ Interaction (pick / select / camera)
```

`ThreeRenderer` lives under `render/three/`; tests use `NullRenderer`. glTF URIs in `mesh` params load through injectable `createDefaultAssetLoader()` / `AssetLoader`.

### Interaction, camera, events

Orbit camera drag + wheel zoom when `Renderer.capabilities.picking` is true. Hover and click pick update host selection; `pickable: false` on layer or entity skips hits.

Events: `selectionChanged`, `hoverChanged`, `cameraChanged`, `error` (e.g. asset load failure). Scene mutation stays via `apply`, not edit gestures in phase 1.

`setCamera` accepts mode `orbit` and pose/target; document `camera` is the serializable snapshot for `load`/export.

### Seam to future Studio and relation to Canvas2D

```text
Future Studio
├── Panel Topo2D  →  @neuravoxel/aitopo           (GraphDocument)
├── Panel Scene3D →  @neuravoxel/aitopo-scene3d   (SceneDocument)
└── Player / channels / layout / MCAP·WS          (out of engine)

Phase 1: Scene3D engine library shipped; demo at experiments/scene3d-host
```

Studio later: Player feeds `MessageProjection` (or applies patches); Scene3D panel mounts `SceneHost`. Topo2D panel keeps today's `Network`. No mandatory dual-write between documents. Shared vocabulary: embed lifecycle (`mount`/`destroy`), Document/Patch/Events style, and Studio panel slots.

### Phase-1 scope delivered vs deferred

**Shipped:** package scaffold, `parseSceneDocument` / Zod schema, patch apply/invert, `SceneHost` mount loop, `ThreeRenderer`, built-in extensions, orbit + pick/hover/selection events, `MessageProjection` interface + `NoopMessageProjection`, `experiments/scene3d-host`.

**Still out of phase 1:** Studio UI, Player, MCAP, Foxglove WS; DC/ADAS domain kinds; clean-room WebGL; `GraphDocument` ↔ `SceneDocument` conversion; full transform UI; physics; replacing 2D Canvas Wave N.

## Alternatives considered

- **Same product, GraphDocument + WebGL Renderer:** rejected — 2D topology fields cannot absorb frames, meshes, and timed projections without breaking the AI/plugin contract; Studio's message path would still need a second model.
- **Clean-room WebGL kernel (twaver3d-class rewrite):** rejected for phase 1 — blocks "business-ready library" timeline; reconsider only if Three cannot meet a measured contract.
- **Engine + communication kernel in phase 1 (Player/WS with the library):** rejected — widens the first ship; projection interface is enough for Studio to attach later.
- **Full Studio in phase 1:** rejected — user locked engine-library-first.
- **DC- or ADAS-first primitives:** rejected — user chose neutral scene graph; verticals become extensions.
- **Satisfy 2D performance Wave N with this package:** rejected — Wave N is about topology Canvas2D scale; Scene3D is a sibling product surface. Cross-link only.

## Consequences

- EN/ZH pair lives under `.agents/notes/implemented/architecture/` and must pass `pnpm run doc-sync` when facts change.
- Callers depend only on `@neuravoxel/aitopo-scene3d` public exports; `three` remains a private dependency. Build emit goes to `packages/scene3d/lib/` (gitignored).
- Three behind an adapter can still leak dispose/material assumptions into extensions — `Renderable` ownership and dispose contracts stay explicit in extension code.
- Phase 1 limits built-in kinds to four; point cloud / rack kinds wait for a proven extension seam.
- README and package docs must keep Scene3D labeled a sibling engine, not the topology WebGL backend (Wave N).
- `MessageProjection` stays minimal until Studio lands so it does not become a second patch language.
- Consumers run `pnpm build` in the scene3d package (or workspace build) before resolving `lib/` exports from dependents.