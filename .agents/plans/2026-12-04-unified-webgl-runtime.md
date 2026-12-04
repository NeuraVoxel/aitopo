# Unified WebGL Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Plan location note:** Plans live under `.agents/plans/` per repository convention (not `docs/superpowers/plans/`).
>
> **Commits:** Do **not** `git commit` / `git push` unless the user explicitly asks. Checkbox “commit” steps mean: stop and offer a commit summary for approval.

**Goal:** Migrate dual-mode hosts to a single WebGLRuntime (orthographic ↔ perspective) behind `@neuravoxel/aitopo/webgl`, keeping one Network/Protocol management surface and leaving the Canvas2D 2D-only path unchanged.

**Architecture:** Dual-mode Network mounts WebGLRuntime only (SceneSync + CameraRig + Pick). `setRenderMode('2d'|'3d')` becomes a **projection / interaction** switch, not a Canvas2D↔WebGL paint-backend swap. Presenters resolve by kind and update scene handles. Vertical packs (`installAdas` first) register kind → Presenter + assets. Pure 2D hosts keep ViewSet + dirty-rect + Canvas2DRenderer.

**Tech Stack:** TypeScript, Zod, Vitest + happy-dom, optional peer `three`, existing `@neuravoxel/aitopo` + `./webgl` export.

**Spec:** [`.agents/notes/implemented/architecture/2026-12-04-unified-webgl-runtime.md`](../notes/implemented/architecture/2026-12-04-unified-webgl-runtime.md)

**Bounds:** [feasibility bounds](../notes/implemented/architecture/2026-12-04-dual-render-feasibility-bounds.md)

**Transitional reference:** [Presenter stack](../notes/implemented/architecture/2026-12-04-render-mode-presenter-stack.md)

## Global Constraints

- One package, two entries: `.` must not statically import `three` / WebGLRuntime; `./webgl` is the dual-mode entry.
- Dual-mode never mounts `Canvas2DRenderer`. 2D-only never mounts WebGLRuntime.
- Do not force ViewSet dirty-rect onto WebGL; SceneSync owns WebGL invalidate.
- Cube / Tube / mesh names stay in Presenter / Runtime primitives — never protocol element types.
- Orthogonal to [performance Wave N](../notes/proposed/architecture/2026-09-11-performance-roadmap.md).
- Fail loud when dual-mode mount lacks `createWebGLRuntime` / pick.
- Do not commit/push unless the user asks.
- Promote the unified-webgl-runtime Agent Note `proposed/` → `implemented/` only after Chunks 1–4 ship (Chunk 5 may same PR).

**Projection pin:**

```ts
export type ProjectionMode = 'ortho' | 'perspective'
// Keep public alias RenderMode = '2d' | '3d' mapping: '2d'→ortho, '3d'→perspective
```

**Presenter resolve pin (target):** `presenterKeyFor*` by `type`/`kind` only; `PaintContext.projection` carries ortho|perspective. During Chunk 3 transition, Registry may dual-read old `(mode, kind)` slots then drop mode key.

---

## File map

| Path | Responsibility |
|------|----------------|
| `src/render/webgl/runtime/types.ts` | `WebGLRuntime`, `ProjectionMode`, mount options |
| `src/render/webgl/runtime/scene-sync.ts` | id → Object3D; apply document/patch deltas; pose hot path |
| `src/render/webgl/runtime/camera-rig.ts` | ortho ↔ perspective cameras; get/set session camera3 |
| `src/render/webgl/runtime/pick-adapter.ts` | raycast → document id |
| `src/render/webgl/runtime/create-webgl-runtime.ts` | factory; fail loud if `three` missing |
| `src/render/webgl/runtime/index.ts` | public Runtime exports |
| `src/render/webgl/primitives/*.ts` | box / line-tube helpers used by default Presenters |
| `src/render/webgl/webgl-renderer.ts` | Adapt or thin-wrap Runtime to existing `Renderer` seam for Network RAF (prefer Runtime-owned paint; keep overlay chrome strategy explicit) |
| `src/presentation/types.ts` | `PaintContext` with `projection`; Presenter paint against SceneSync handles |
| `src/presentation/registry.ts` | kind-primary resolve (+ transitional dual-read) |
| `src/presentation/defaults-webgl.ts` | geometric default Presenters → primitives |
| `src/network/network.ts` | backend strategy: `canvas2d` \| `webgl`; validate branch; projection switch without remounting Canvas2D |
| `src/interaction/orbit-camera.ts` | perspective bind (existing) |
| `src/interaction/*` | ortho pan/zoom bind for dual-mode (reuse or adapt 2D pan/zoom against CameraRig) |
| `src/render/webgl/index.ts` | re-export Runtime factory on `./webgl` |
| `experiments/adas-presenters/` | real Presenters + AssetCatalog stub via SceneSync |
| `tests/webgl-runtime.spec.ts` | create, projection switch, fail loud |
| `tests/scene-sync-pose.spec.ts` | pose patch updates transform without full rebuild |
| `tests/presentation-registry-kind.spec.ts` | kind-primary resolve |
| `tests/render-mode.spec.ts` | update: dual-mode no longer swaps to Canvas2DRenderer |
| Agent Note | promote proposed → implemented after ship |

---

## Chunk 1: WebGLRuntime skeleton + factory

### Task 1: Runtime types + failing create test

**Files:**
- Create: `src/render/webgl/runtime/types.ts`
- Create: `src/render/webgl/runtime/create-webgl-runtime.ts`
- Create: `tests/webgl-runtime.spec.ts`
- Modify: `src/render/webgl/index.ts`

**Interfaces:**
- Produces: `createWebGLRuntime(options): WebGLRuntime` throwing if `three` unavailable
- Produces: `WebGLRuntime` with `setProjection`, `getProjection`, `dispose`, `hitTestScreen` stubs

- [ ] **Step 1:** Write failing test — `createWebGLRuntime` with injectable fake three succeeds; without three throws clear error.
- [ ] **Step 2:** Implement minimal factory + types.
- [ ] **Step 3:** `pnpm exec vitest run --config vitest.config.ts tests/webgl-runtime.spec.ts`
- [ ] **Step 4:** Offer commit — `feat(webgl): add WebGLRuntime factory seam`

### Task 2: CameraRig projection switch

**Files:**
- Create: `src/render/webgl/runtime/camera-rig.ts`
- Modify: `tests/webgl-runtime.spec.ts`

**Interfaces:**
- Consumes: Task 1 Runtime
- Produces: `setProjection('ortho'|'perspective')` swaps active camera; `getCamera3` / `setCamera3`

- [ ] **Step 1:** Failing tests — switch ortho↔perspective without dispose; camera3 round-trip.
- [ ] **Step 2:** Implement CameraRig; wire into Runtime.
- [ ] **Step 3:** Re-run `tests/webgl-runtime.spec.ts`
- [ ] **Step 4:** Offer commit — `feat(webgl): CameraRig ortho/perspective switch`

---

## Chunk 2: SceneSync + pick + default primitives

### Task 3: SceneSync document apply + pose hot path

**Files:**
- Create: `src/render/webgl/runtime/scene-sync.ts`
- Create: `src/render/webgl/primitives/box.ts` (minimal)
- Create: `tests/scene-sync-pose.spec.ts`

**Interfaces:**
- Produces: `syncDocument(doc)`, `applyPatch(patch)` or Network-driven hooks; `updatePose(id, pose)` updates matrix only
- Consumes: PresentationRegistry resolve for kind → Presenter attach

- [ ] **Step 1:** Failing test — load two nodes as boxes; `updateNode` pose changes transform; object identity stable by id.
- [ ] **Step 2:** Implement SceneSync + box primitive.
- [ ] **Step 3:** Run `tests/scene-sync-pose.spec.ts`
- [ ] **Step 4:** Offer commit — `feat(webgl): SceneSync with pose hot path`

### Task 4: PickAdapter

**Files:**
- Create: `src/render/webgl/runtime/pick-adapter.ts`
- Modify: `tests/webgl-hit.spec.ts` (or new runtime pick test)

- [ ] **Step 1:** Failing test — stubbed ray hit returns document id.
- [ ] **Step 2:** Implement pick; Runtime.hitTestScreen delegates.
- [ ] **Step 3:** Run pick tests
- [ ] **Step 4:** Offer commit — `feat(webgl): Runtime PickAdapter`

---

## Chunk 3: Network dual-mode mount + projection semantics

### Task 5: Backend strategy on Network

**Files:**
- Modify: `src/network/network.ts`
- Modify: `src/network` options types
- Modify: `tests/render-mode.spec.ts`

**Interfaces:**
- Produces: `NetworkOptions.createWebGLRuntime?` (preferred) or adapt existing `createWebGLRenderer` to Runtime
- Behavior: If Runtime provided → dual-mode path (no Canvas2DRenderer). `setRenderMode('2d'|'3d')` only changes projection + interaction bind.
- 2D-only (no Runtime factory) → unchanged Canvas2D path.

- [ ] **Step 1:** Failing tests — with Runtime, `setRenderMode('3d')` then `'2d'` does not construct Canvas2DRenderer; projection is perspective then ortho; without Runtime, `setRenderMode('3d')` still fails loud.
- [ ] **Step 2:** Implement validate/paint branch; remove dual-mode paint-backend swap.
- [ ] **Step 3:** `pnpm exec vitest run --config vitest.config.ts tests/render-mode.spec.ts tests/webgl-runtime.spec.ts`
- [ ] **Step 4:** Offer commit — `feat(network): dual-mode uses WebGLRuntime projection switch`

### Task 6: Interaction bind on projection change

**Files:**
- Modify: `src/network/network.ts` and/or host-facing helpers
- Modify: `src/interaction/orbit-camera.ts` as needed
- Test: extend `tests/render-mode.spec.ts` (interaction module swap smoke)

- [ ] **Step 1:** Failing test or documented host API — perspective attaches Orbit; ortho attaches pan/zoom-compatible module against CameraRig.
- [ ] **Step 2:** Implement bind/unbind on projection change (engine-owned if already swapping; else export helper used by experiment).
- [ ] **Step 3:** Run render-mode tests
- [ ] **Step 4:** Offer commit — `feat(interaction): bind orbit vs pan on projection`

---

## Chunk 4: Registry kind-primary + WebGL default Presenters

### Task 7: Kind-primary PresentationRegistry

**Files:**
- Modify: `src/presentation/registry.ts`, `types.ts`, `keys.ts`
- Create: `tests/presentation-registry-kind.spec.ts`
- Modify: `tests/presentation-registry.spec.ts` as needed

- [ ] **Step 1:** Failing tests — register once per kind; resolve ignores mode key; `PaintContext.projection` available to paint.
- [ ] **Step 2:** Implement kind-primary + transitional dual-read of legacy `(mode, kind)` if demos still register both; then prefer kind-only API in exports.
- [ ] **Step 3:** Run presentation registry tests + typecheck
- [ ] **Step 4:** Offer commit — `feat(presentation): kind-primary Presenter resolve`

### Task 8: defaults-webgl Presenters

**Files:**
- Create: `src/presentation/defaults-webgl.ts`
- Modify: Network dual-mode construct to `installGeometricWebglDefaults`
- Test: scene-sync / render-mode smoke

- [ ] **Step 1:** Failing test — without vertical install, nodes/edges appear as box/line under Runtime.
- [ ] **Step 2:** Wire defaults to primitives via SceneSync.
- [ ] **Step 3:** Run relevant webgl tests
- [ ] **Step 4:** Offer commit — `feat(presentation): WebGL geometric default Presenters`

---

## Chunk 5: ADAS vertical pack exemplar

### Task 9: Real installAdas → SceneSync

**Files:**
- Modify: `experiments/adas-presenters/src/install-adas.ts`, `main.ts`
- Modify: `tests/install-adas.spec.ts`
- Optional: minimal AssetCatalog stub module in experiment

- [ ] **Step 1:** Failing test — `installAdas` registers vehicle/lane; resolve returns overrides; uninstall restores defaults.
- [ ] **Step 2:** Presenters update distinct visuals (color/mesh flag) via SceneSync — not empty paint stubs.
- [ ] **Step 3:** Manual: `cd experiments/adas-presenters && pnpm dev` — toggle 2D/3D is projection-only on WebGL; HUD shows ortho/perspective.
- [ ] **Step 4:** Offer commit — `feat(adas): installAdas drives WebGLRuntime Presenters`

---

## Chunk 6: Docs promote + gates

### Task 10: Note promotion + doc-sync

**Files:**
- Move/promote: `.agents/notes/proposed/architecture/2026-12-04-unified-webgl-runtime.md` (+ `.zh.md`) → `implemented/`
- Update cross-links in feasibility + Presenter-stack Consequences (transitional language past tense where migrated)
- Run: `pnpm run doc-sync`, `pnpm run typecheck`, focused vitest list below

- [ ] **Step 1:** Promote note pair; repair inbound links.
- [ ] **Step 2:** `pnpm run doc-sync && pnpm run typecheck`
- [ ] **Step 3:** `pnpm exec vitest run --config vitest.config.ts tests/webgl-runtime.spec.ts tests/scene-sync-pose.spec.ts tests/presentation-registry-kind.spec.ts tests/render-mode.spec.ts tests/webgl-hit.spec.ts tests/install-adas.spec.ts tests/graph-pose.spec.ts`
- [ ] **Step 4:** Offer commit — `docs(architecture): promote unified WebGL runtime note`

---

## Out of scope (this plan)

- Datacenter / robot vertical packages (copy ADAS pattern later)
- Retiring Canvas2D or performance Wave N
- Document-driven multi-View (side-by-side 2D+3D)
- Full Path/ShapeNode extrusion fidelity (tier G may remain placeholder)
- Second npm package / mandatory dual IIFE

## Verification matrix

| Chunk | Tests |
|-------|-------|
| 1 | `webgl-runtime.spec.ts` |
| 2 | `scene-sync-pose.spec.ts`, pick tests |
| 3 | `render-mode.spec.ts` |
| 4 | `presentation-registry-kind.spec.ts` |
| 5 | `install-adas.spec.ts` + manual :5190 |
| 6 | `doc-sync`, `typecheck`, focused vitest suite |
