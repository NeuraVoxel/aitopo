# Dual render mode + Presenter mapping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Plan location note:** Plans live under `.agents/plans/` per repository convention (not `docs/superpowers/plans/`).
>
> **Commits:** Do **not** `git commit` / `git push` unless the user explicitly asks. Checkbox “commit” steps mean: stop and offer a commit summary for approval.

**Goal:** Ship a single-document `RenderMode` (`2d` | `3d`) stack with `PresentationRegistry` (geometric defaults + business `type`/`kind` overrides), additive `pose` / `size3` / `camera3`, HitAdapter split, a minimal WebGL backend (Cube/Tube), and an external ADAS `install*` exemplar — without forking a second document model.

**Architecture:** Protocol stays the authority. Logical Views stay mode-agnostic. Presenters map validated elements to Canvas2D or WebGL. `Network.setRenderMode` swaps Renderer + HitAdapter + camera interaction; edit interactions still emit `GraphPatch`. Business packages register Presenters; the engine never hard-codes ADAS kinds.

**Tech Stack:** TypeScript, Zod, existing Vitest + happy-dom, Canvas2D (current), WebGL via optional peer `three` behind `src/render/webgl/` (core `dependencies` stay zod-only).

**Spec:** [`.agents/notes/implemented/architecture/2026-12-04-render-mode-presenter-stack.md`](../notes/implemented/architecture/2026-12-04-render-mode-presenter-stack.md)

## Global Constraints

- Document `version` stays `1`. Omitted new fields ≡ today’s 2D-only behavior.
- Presenter lookup keys (lock for all tasks):
  - **Node:** `node.type` (already required)
  - **Edge:** `edge.kind ?? 'edge'`
  - **Group:** `group.kind ?? 'group'` (add optional `kind` on `GraphGroup`)
  - **Path / ShapeNode:** `kind ?? 'path' | 'shapeNode'` only if a Presenter is registered; v1 3D defaults may skip or use simple extrusion placeholders
- 3D names (Cube, Tube, Mesh) appear **only** in Presenter / WebGL modules — never as `GraphDocument` element types.
- Orthogonal to [performance Wave N](../notes/proposed/architecture/2026-09-11-performance-roadmap.md): do not block on J–M; do not claim this replaces 2D throughput work.
- Fail loud: `setRenderMode('3d')` without a WebGL backend / HitAdapter throws at the call site.
- Promote the proposed Agent Note to `implemented/` only after Chunks 1–4 ship (Chunk 5 ADAS package may land in the same PR or immediately after).
- Prefer small focused files under `src/presentation/` and `src/render/webgl/`; do not grow `network.ts` with Three imports.

**Pose / size sync rule (pin):**

```ts
/** World pose; angles in degrees (match GraphNode.angle). Omitted axes ≡ 0. */
export interface GraphPose {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly yaw?: number
  readonly pitch?: number
  readonly roll?: number
}

/** 3D box extents in world units. Omitted → derive from w/h + defaultDepth. */
export interface GraphSize3 {
  readonly w: number
  readonly h: number
  readonly d: number
}
```

- If `pose` is present: 3D uses `pose`; 2D position uses `pose.x/y` **after** load/apply normalize that mirrors into `x/y` (writers of `updateNode` that set `pose` must also set `x/y`, or apply normalizes them).
- Move interaction: if node has `pose`, patch `{ pose: { …pose, x: nx, y: ny }, x: nx, y: ny }`; else patch `{ x, y }` only.
- `angle` (2D body rotation) stays independent of `pose.yaw` in v1 (document the dual; do not silent-overwrite).
- Default 3D depth when `size3` omitted: `d = h ?? 50` (same default height as 2D body).

**Camera3 (pin):**

```ts
export interface GraphCamera3 {
  readonly position: { readonly x: number; readonly y: number; readonly z: number }
  readonly target: { readonly x: number; readonly y: number; readonly z: number }
  readonly up?: { readonly x: number; readonly y: number; readonly z: number } // default +Y
  readonly fov?: number // degrees; default 50
}
```

Optional on `GraphDocument.camera3`. Session cache by SubNetwork path mirrors existing 2D camera-by-path.

---

## File map

| Path | Responsibility |
|------|----------------|
| `src/protocol/types.ts` | `GraphPose`, `GraphSize3`, `GraphCamera3`; optional on Node/Group; `GraphDocument.camera3?`; `GraphGroup.kind?` |
| `src/protocol/schema.ts` | Zod for new fields + `updateNode`/`updateGroup` partials |
| `src/protocol/patch.ts` / `invert.ts` | Pass-through + invert for new fields; normalize `x/y` ↔ `pose.x/y` on apply |
| `src/presentation/types.ts` | `RenderMode`, `Presenter`, `PaintContext`, `BaseKind`, `HitResult` shared bits |
| `src/presentation/registry.ts` | `PresentationRegistry` resolve order (override → default → warn) |
| `src/presentation/keys.ts` | `presenterKeyForNode/Edge/Group` helpers |
| `src/presentation/defaults-2d.ts` | Default Presenters that delegate to existing Canvas2D paint path (thin adapters) |
| `src/presentation/defaults-3d.ts` | Cube / Tube / Container Presenters |
| `src/render/webgl/webgl-renderer.ts` | `WebGLRenderer` implementing `Renderer` (or a parallel `Renderer3` if dual-canvas contract does not fit — prefer adapting `Renderer` with no-op dirty-rect) |
| `src/render/webgl/hit-adapter.ts` | Raycast → document `id` |
| `src/network/network.ts` | `setRenderMode`, mode state, swap renderer/hit/camera interactions; **no** `three` import |
| `src/network/hit.ts` (or facet on host) | `HitAdapter` interface; 2D adapter wraps today’s hitTest |
| `src/interaction/orbit-camera.ts` | 3D orbit/pan/dolly; attach only in 3D mode |
| `src/interaction/move-node.ts` | Pose-aware commit when `pose` present |
| `src/index.ts` | Export registry types + `PresentationRegistry` + `setRenderMode` surface |
| `packages/aitopo-adas/` or `experiments/adas-presenters/` | `installAdas(network)` exemplar (Chunk 5) |
| `tests/presentation-registry.spec.ts` | Resolve order |
| `tests/graph-pose.spec.ts` | Parse / patch / sync |
| `tests/render-mode.spec.ts` | Mode switch without reload; fail loud without 3D backend |
| `tests/webgl-hit.spec.ts` | Same id under stubbed raycast (jsdom-friendly fake) |
| Agent Note promote | After ship |

---

## Chunk 1: Protocol geometry + camera3

### Task 1: Types + Zod + parse

**Files:** `src/protocol/types.ts`, `schema.ts`, `parse.ts` (if extra asserts), `index.ts`, `src/index.ts`, `tests/graph-pose.spec.ts`

- [ ] **Step 1: Failing tests** — accept node with `pose` + `size3`; reject non-finite pose components; omit ≡ no pose; document `camera3` optional; `GraphGroup.kind` optional string.

- [ ] **Step 2: Add types** — `GraphPose`, `GraphSize3`, `GraphCamera3` as pinned above; fields on `GraphNode`, `GraphGroup` (`pose?`, `size3?`, `kind?` on group); `GraphDocument.camera3?`.

- [ ] **Step 3: Zod** — object schemas; wire into node/group/document schemas and `updateNode` / `updateGroup` patches.

- [ ] **Step 4: Tests PASS**

```bash
pnpm exec vitest run --config vitest.config.ts tests/graph-pose.spec.ts
pnpm run typecheck
```

- [ ] **Step 5: Offer commit** — `feat(protocol): add pose, size3, camera3 for dual render mode`

---

### Task 2: Patch apply + invert + x/y mirror

**Files:** `src/protocol/patch.ts`, `invert.ts`, `tests/graph-pose.spec.ts`

- [ ] **Step 1: Failing tests** — `updateNode` with `{ pose: { x: 10, y: 20, z: 0 } }` results in document node having `x: 10`, `y: 20`, and same pose; invert restores prior pose and x/y; update only `x/y` when pose exists also updates `pose.x/y` (keep z/yaw).

- [ ] **Step 2: Implement normalize helpers** in patch apply (single function used by updateNode/updateGroup).

- [ ] **Step 3: Tests PASS** including existing `tests/patch.spec.ts` if present.

```bash
pnpm exec vitest run --config vitest.config.ts tests/graph-pose.spec.ts tests/patch.spec.ts
```

---

## Chunk 2: PresentationRegistry (2D path unchanged)

### Task 3: Registry + keys

**Files:** Create `src/presentation/{types,keys,registry}.ts`, `src/presentation/index.ts`, `tests/presentation-registry.spec.ts`

- [ ] **Step 1: Failing tests**

```ts
// resolve: register('3d','vehicle') wins over default node Cube
// resolve: no override → default for baseKind
// resolve: unknown kind + no default → throws in strict mode OR returns Placeholder and records warning (pin: **throw in resolveStrict**, soft warn in resolve)
```

Pin v1: `resolve` returns placeholder + calls optional `onMissing` callback; `Network.setRenderMode('3d')` uses defaults that always exist for `node|edge|group`. Business `install` uses `register`.

- [ ] **Step 2: Implement `PresentationRegistry`** with `setDefault` / `register` / `resolve` / `unregister` (for install disposer).

- [ ] **Step 3: `presenterKeyFor*`** helpers matching Global Constraints.

- [ ] **Step 4: Tests PASS**

```bash
pnpm exec vitest run --config vitest.config.ts tests/presentation-registry.spec.ts
```

---

### Task 4: Wire registry into Network (still Canvas2D only)

**Files:** `src/network/network.ts`, `src/presentation/defaults-2d.ts`, `tests/render-mode.spec.ts`

- [ ] **Step 1: Failing tests** — `network.presentation` (or `getPresentationRegistry()`) exposes registry; registering a 2D override for `type: 'vehicle'` is visible to `resolve('2d', …)`; default mode is `'2d'`; `getRenderMode()` returns `'2d'`.

- [ ] **Step 2: Construct registry in Network**; install geometric 2D defaults that are **identity adapters** (paint still goes through today’s ViewSet → Canvas2DRenderer path). Goal of this task is API surface, not re-plumbing every draw call.

- [ ] **Step 3: `setRenderMode('2d')` no-op success; `setRenderMode('3d')` throws `Error` with message containing `3d backend` until Chunk 3.**

- [ ] **Step 4: Tests PASS + typecheck**

```bash
pnpm exec vitest run --config vitest.config.ts tests/render-mode.spec.ts
pnpm run typecheck
```

**Note:** Full Presenter-driven 2D paint rewrite is **out of scope** for v1. 2D keeps ViewSet→Renderer. Registry is live for business registration and for 3D paint path in Chunk 3.

---

## Chunk 3: WebGL backend + 3D defaults

### Task 5: Optional peer + WebGLRenderer scaffold

**Files:** `package.json` (`peerDependencies` / `peerDependenciesMeta` for `three`), `src/render/webgl/*`, `src/render/index.ts`, `tests/webgl-renderer.spec.ts` (skip or mock if three absent)

- [ ] **Step 1:** Add `three` as **optional peer** (`peerDependenciesMeta.three.optional: true`). Do not add to `dependencies`.

- [ ] **Step 2:** `WebGLRenderer` mounts a WebGL canvas (replace or cover root; overlay may stay 2D for chrome in v1 — pin: **root = WebGL scene, overlay = existing 2D canvas for selection chrome projected via screen projection helper**).

- [ ] **Step 3:** Failing test with mocked three (or vitest dynamic import): creating renderer with a fake canvas does not throw when `three` is importable; factory `createWebGLRenderer` throws clear error when `three` missing.

- [ ] **Step 4: Minimal scene** — sync Cube meshes for nodes from `pose`/`size3`/fallback; Tube or Line2 for edges between endpoint centers; dispose on clear/load.

- [ ] **Step 5: Tests PASS** (mock-level); manual note: `pnpm run demo` not required until Task 7 sample.

---

### Task 6: defaults-3d Presenters + Network mode switch

**Files:** `src/presentation/defaults-3d.ts`, `src/network/network.ts`, `tests/render-mode.spec.ts`

- [ ] **Step 1: Failing tests** — with injected fake WebGL backend, `setRenderMode('3d')` succeeds; `load(doc)` then switch mode does not require second `load`; `getRenderMode()` is `'3d'`; switch back to `'2d'` restores Canvas2D renderer.

- [ ] **Step 2: `NetworkOptions.createWebGLRenderer?`** or resolve via dynamic import factory so `network.ts` never statically imports `three`.

- [ ] **Step 3: On mode switch** — dispose previous root backend; rebuild 3D object map from scene; keep document/selection; restore camera for mode (2D viewport vs camera3/session).

- [ ] **Step 4: Tests PASS + typecheck**

```bash
pnpm exec vitest run --config vitest.config.ts tests/render-mode.spec.ts
pnpm run typecheck
```

---

## Chunk 4: Hit + camera + move parity

### Task 7: HitAdapter

**Files:** `src/network/hit-adapter.ts` (new), `src/render/webgl/hit-adapter.ts`, `src/network/network.ts`, `src/interaction/types.ts` (only if host facet needs it), `tests/webgl-hit.spec.ts`

- [ ] **Step 1: Interface**

```ts
export interface HitAdapter {
  hitTestScreen(sx: number, sy: number): { id: string; kind: string } | null
}
```

- [ ] **Step 2:** 2D adapter wraps existing `Network.hitTestScreen`. 3D adapter raycasts pickables tagged with `userData.aitopoId`.

- [ ] **Step 3: Failing tests** — fake intersection list returns expected id; empty → null; SelectActivate uses adapter (integration smoke with stub network if heavy).

- [ ] **Step 4: `setRenderMode('3d')` fails loud if 3D HitAdapter missing.**

---

### Task 8: Orbit camera + pose-aware MoveNode

**Files:** `src/interaction/orbit-camera.ts`, `src/interaction/move-node.ts`, `src/network/network.ts` (swap pan-zoom vs orbit), `tests/move-node-pose.spec.ts`

- [ ] **Step 1:** Orbit interaction: pointer drag orbit, shift/middle pan, wheel dolly; writes session camera3; optional `commitCamera3` later (v1 session-only is OK if `doc.camera3` load works on enter).

- [ ] **Step 2:** When mode is 3D, default interactions use Orbit instead of PanZoom; Edit pack unchanged.

- [ ] **Step 3:** MoveNode commit uses pose sync rule from Global Constraints; add unit tests on the patch helper / commit path.

- [ ] **Step 4:**

```bash
pnpm exec vitest run --config vitest.config.ts tests/move-node-pose.spec.ts tests/webgl-hit.spec.ts
pnpm run typecheck
```

---

## Chunk 5: ADAS install exemplar + docs

### Task 9: External install package (minimal)

**Files:** Prefer `experiments/adas-presenters/` (throwaway-friendly) **or** `packages/aitopo-adas/` if the repo already prefers packages — **pin: start in `experiments/adas-presenters/`** to match Leafer/perf-grid experiment policy; promote to package only on product request.

- [ ] **Step 1:** `installAdas(network): () => void` registers 2D/3D Presenters for `vehicle` / `lane` (lane may map to Path or Node per existing ADAS samples — use `type: 'vehicle'` nodes and Path kinds already in demo).

- [ ] **Step 2:** Disposer calls `registry.unregister` for those keys.

- [ ] **Step 3:** README in experiment: load sample doc, `setRenderMode('3d')`, note three peer install.

- [ ] **Step 4:** Engine `src/` must not import the experiment.

---

### Task 10: Promote Agent Note + link plan

**Files:** Move note pair `proposed/` → `implemented/architecture/`, rewrite to Decision skeleton, link this plan from Consequences; `pnpm run doc-sync`.

- [ ] **Step 1:** Promote only after Chunks 1–4 are on the branch and evidence listed below is green.

- [ ] **Step 2:**

```bash
pnpm run doc-sync
pnpm run check:ci
```

---

## Evidence (narrowest)

| Chunk | Evidence |
|-------|----------|
| 1 | `tests/graph-pose.spec.ts`, `tests/patch.spec.ts`, `pnpm run typecheck` |
| 2 | `tests/presentation-registry.spec.ts`, `tests/render-mode.spec.ts`, typecheck |
| 3 | `tests/render-mode.spec.ts`, `tests/webgl-renderer.spec.ts`, typecheck |
| 4 | `tests/webgl-hit.spec.ts`, `tests/move-node-pose.spec.ts`, typecheck |
| 5 | Manual experiment README; `doc-sync`; note promote |

Do **not** default to full `pnpm test` until pre-push / CI.

---

## Out of scope (explicit)

- Rewriting all 2D paint through Presenters
- Physics, GIS, point-cloud editor
- Batch Tube instancing for perf-grid parity
- Making `three` a hard dependency of `@neuravoxel/aitopo`
- Superseding Canvas2D performance Waves J–M

---

## Spec coverage self-check

| Spec item | Task |
|-----------|------|
| Single GraphDocument | All chunks |
| RenderMode 2d/3d | 4, 6 |
| PresentationRegistry C | 3, 9 |
| Cube not in protocol | 5–6 (webgl only) |
| pose/size3/camera3 | 1–2, 8 |
| HitAdapter + shared id | 7 |
| Edit → GraphPatch | 8 |
| Business install* | 9 |
| Orthogonal to Wave N | Constraints + note promote |
| Fail loud | 4, 6, 7 |

## Placeholder / consistency self-check

- Presenter keys locked to `type` / `kind` (not a new parallel `kind` on nodes).
- Pose sync rule stated once in Global Constraints; Tasks 2 and 8 reference it.
- `three` optional peer only; Network has no static Three import.
- No TBD steps remain for v1 pins (overlay stays 2D; camera3 session-OK; experiment path for ADAS).
