# Scene3D Engine Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Plan location note:** This repository places planning artifacts under `.agents/plans/` (not `docs/superpowers/plans/`) per existing plans and Agent Note placement rules.
>
> **Commits:** Do **not** `git commit` or `git push` unless the user explicitly asks. Checkbox “commit” steps mean: stop and offer a commit summary for approval.

**Goal:** Ship phase-1 `@neuravoxel/aitopo-scene3d`: embeddable `SceneHost` with independent `SceneDocument`/Patch, Foxglove-style extensions, Three.js behind a Renderer adapter, orbit camera + pick events, and a `MessageProjection` stub — without touching the Canvas2D `GraphDocument` path.

**Architecture:** Sibling package under `packages/scene3d`. Core owns document, transform tree, frame loop, pick arbitration, and camera. Extensions claim `kind`s and own Renderables. `ThreeRenderer` is the only production adapter; tests use `NullRenderer`. Root `@neuravoxel/aitopo` stays Topo2D-only.

**Tech Stack:** TypeScript (NodeNext), Zod, Three.js (package-private), Vitest, Vite (experiment host).

**Spec:** [`.agents/notes/implemented/architecture/2026-12-05-scene3d-engine-library.md`](../notes/implemented/architecture/2026-12-05-scene3d-engine-library.md)

## Global Constraints

- Do **not** import from or mutate root `src/` GraphDocument / Network as a shared element model.
- Public API of `@neuravoxel/aitopo-scene3d` must not re-export `three` types or require callers to `import 'three'`.
- Pose wire form is `position: {x,y,z}` + `orientation: {x,y,z,w}` (unit quaternion). No euler on the wire.
- Built-in kinds only: `group` | `mesh` | `instances` | `axes`. Unknown kinds are ignored by core.
- `data` on entities is opaque; renderer and extensions never paint from `data`.
- No Player, WebSocket, MCAP, Studio UI, DC/ADAS domain kinds in this plan.
- Does **not** implement 2D performance Wave N.
- Prefer TDD: failing test → implement → pass for each task’s behavioral deliverable.
- After the library ships, promote the architecture Agent Note to `implemented/` in the same change that lands the package (rewrite Proposal → Decision, fold Acceptance/Risks → Consequences).

---

## File map

| Path | Responsibility |
|------|----------------|
| `pnpm-workspace.yaml` | Add workspace package globs for root + `packages/scene3d` |
| `packages/scene3d/package.json` | `@neuravoxel/aitopo-scene3d`; dep `zod`, `three`; scripts test/typecheck/build |
| `packages/scene3d/tsconfig.json` | Strict NodeNext; `rootDir` `src`; `outDir` `lib` |
| `packages/scene3d/vitest.config.ts` | `tests/**/*.spec.ts` |
| `packages/scene3d/src/protocol/types.ts` | `SceneDocument`, frames, layers, entities, pose, camera, patch ops |
| `packages/scene3d/src/protocol/schema.ts` | Zod schemas |
| `packages/scene3d/src/protocol/parse.ts` | `parseSceneDocument` |
| `packages/scene3d/src/protocol/patch.ts` | `applyScenePatch` |
| `packages/scene3d/src/protocol/invert.ts` | `invertSceneOp` / `invertScenePatch` |
| `packages/scene3d/src/protocol/index.ts` | Re-exports |
| `packages/scene3d/src/model/transform-tree.ts` | Frame graph → world matrix |
| `packages/scene3d/src/model/scene-state.ts` | In-memory indexes over the loaded document |
| `packages/scene3d/src/render/types.ts` | `Renderer`, viewport, draw hooks (no Three) |
| `packages/scene3d/src/render/null-renderer.ts` | Test double |
| `packages/scene3d/src/render/three/three-renderer.ts` | Three adapter (only file tree allowed to import `three`) |
| `packages/scene3d/src/render/three/asset-loader.ts` | Default `AssetLoader` using Three loaders |
| `packages/scene3d/src/extension/types.ts` | `SceneExtension`, `Renderable`, context |
| `packages/scene3d/src/extension/registry.ts` | Kind → extension dispatch |
| `packages/scene3d/src/extension/group.ts` | `GroupExtension` |
| `packages/scene3d/src/extension/axes.ts` | `AxesExtension` |
| `packages/scene3d/src/extension/mesh.ts` | `MeshExtension` (box/sphere primitives + optional URI via AssetLoader) |
| `packages/scene3d/src/extension/instances.ts` | `InstancesExtension` |
| `packages/scene3d/src/projection/types.ts` | `MessageProjection`, `MessageEvent` |
| `packages/scene3d/src/projection/noop.ts` | No-op projection |
| `packages/scene3d/src/host/scene-host.ts` | `SceneHost` public surface |
| `packages/scene3d/src/host/camera-orbit.ts` | Orbit controller (pointer + wheel) |
| `packages/scene3d/src/host/picker.ts` | Pick id arbitration helpers |
| `packages/scene3d/src/index.ts` | Public exports |
| `packages/scene3d/README.md` | Consumer contract; sibling-to-2D disclaimer |
| `packages/scene3d/tests/*.spec.ts` | Protocol, transform, host, extension tests |
| `experiments/scene3d-host/` | Minimal Vite app loading a static scene JSON |
| `.agents/notes/implemented/architecture/2026-12-05-scene3d-engine-library.md` (+ `.zh.md`) | Promoted note after ship |

Root `package.json` / `src/` remain Topo2D; optional root script `test:scene3d` may forward to the workspace package.

---

## Chunk 1: Workspace + package scaffold

### Task 1: Scaffold `@neuravoxel/aitopo-scene3d`

**Files:**
- Modify: `pnpm-workspace.yaml`
- Create: `packages/scene3d/package.json`
- Create: `packages/scene3d/tsconfig.json`
- Create: `packages/scene3d/vitest.config.ts`
- Create: `packages/scene3d/src/index.ts`
- Create: `packages/scene3d/tests/smoke.spec.ts`
- Create: `packages/scene3d/README.md`

**Interfaces:**
- Consumes: none
- Produces: package name `@neuravoxel/aitopo-scene3d`; export placeholder `SCENE3D_PACKAGE = '@neuravoxel/aitopo-scene3d' as const`

- [ ] **Step 1: Write failing smoke test**

```ts
// packages/scene3d/tests/smoke.spec.ts
import { describe, expect, it } from 'vitest'
import { SCENE3D_PACKAGE } from '../src/index.ts'

describe('scene3d package', () => {
  it('exports package id', () => {
    expect(SCENE3D_PACKAGE).toBe('@neuravoxel/aitopo-scene3d')
  })
})
```

- [ ] **Step 2: Run test (expect fail — package missing)**

Run: `cd packages/scene3d && pnpm exec vitest run --config vitest.config.ts tests/smoke.spec.ts`
Expected: FAIL (cannot resolve package / missing file)

- [ ] **Step 3: Wire workspace + minimal package**

`pnpm-workspace.yaml`:

```yaml
packages:
  - '.'
  - 'packages/scene3d'

allowBuilds:
  esbuild: true
  lefthook: true
```

`packages/scene3d/package.json` (essentials):

```json
{
  "name": "@neuravoxel/aitopo-scene3d",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": {
      "types": "./lib/index.d.ts",
      "default": "./lib/index.js"
    }
  },
  "scripts": {
    "test": "vitest run --config vitest.config.ts",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "build": "tsc -p tsconfig.json"
  },
  "dependencies": {
    "three": "^0.180.0",
    "zod": "^4.3.6"
  },
  "devDependencies": {
    "@types/three": "^0.180.0",
    "typescript": "~5.8.2",
    "vitest": "^4.1.8"
  }
}
```

Match root TypeScript strict flags in `tsconfig.json` (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, NodeNext, `allowImportingTsExtensions` + `rewriteRelativeImportExtensions` as in root).

`src/index.ts`:

```ts
export const SCENE3D_PACKAGE = '@neuravoxel/aitopo-scene3d' as const
```

README must state: sibling to `@neuravoxel/aitopo` (Canvas2D topology); not the 2D Wave N WebGL backend; no `three` on the public surface.

- [ ] **Step 4: Install + pass smoke**

Run: `pnpm install` from repo root, then `pnpm --filter @neuravoxel/aitopo-scene3d test`
Expected: PASS

- [ ] **Step 5: Offer commit** (do not commit unless user asks)

Suggested message: `chore(scene3d): scaffold workspace package`

---

## Chunk 2: Protocol

### Task 2: SceneDocument types + Zod + parse

**Files:**
- Create: `packages/scene3d/src/protocol/types.ts`
- Create: `packages/scene3d/src/protocol/schema.ts`
- Create: `packages/scene3d/src/protocol/parse.ts`
- Create: `packages/scene3d/src/protocol/index.ts`
- Modify: `packages/scene3d/src/index.ts`
- Create: `packages/scene3d/tests/scene-document.spec.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `parseSceneDocument(input: unknown): SceneDocument`
  - Types: `SceneDocument`, `SceneEntity`, `SceneFrame`, `SceneLayer`, `SceneCamera`, `Pose`, `Vec3`, `Quat`

Wire types (canonical):

```ts
export interface Vec3 { readonly x: number; readonly y: number; readonly z: number }
export interface Quat { readonly x: number; readonly y: number; readonly z: number; readonly w: number }
export interface Pose {
  readonly position: Vec3
  readonly orientation: Quat
}

export interface SceneFrame {
  readonly id: string
  readonly parentId?: string
  readonly pose: Pose
}

export interface SceneLayer {
  readonly id: string
  readonly visible?: boolean
  readonly pickable?: boolean
}

export type SceneEntityKind = 'group' | 'mesh' | 'instances' | 'axes' | (string & {})

export interface SceneEntity {
  readonly id: string
  readonly kind: SceneEntityKind
  readonly frameId?: string
  readonly layerId?: string
  readonly pose?: Pose
  readonly visible?: boolean
  readonly pickable?: boolean
  readonly params?: Readonly<Record<string, unknown>>
  readonly data?: Readonly<Record<string, unknown>>
}

export interface SceneCamera {
  readonly mode: 'orbit'
  readonly target: Vec3
  readonly position: Vec3
  readonly up?: Vec3
}

export interface SceneDocument {
  readonly version: 1
  readonly meta?: { readonly title?: string; readonly units?: 'm' }
  readonly layers?: readonly SceneLayer[]
  readonly frames?: readonly SceneFrame[]
  readonly entities: readonly SceneEntity[]
  readonly camera?: SceneCamera
}
```

- [ ] **Step 1: Write failing parse tests**

```ts
import { describe, expect, it } from 'vitest'
import { parseSceneDocument } from '../src/protocol/index.ts'

describe('parseSceneDocument', () => {
  it('accepts minimal document', () => {
    const doc = parseSceneDocument({ version: 1, entities: [] })
    expect(doc.version).toBe(1)
    expect(doc.entities).toEqual([])
  })

  it('accepts mesh entity with pose quaternion', () => {
    const doc = parseSceneDocument({
      version: 1,
      frames: [{ id: 'world', pose: { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } } }],
      entities: [{
        id: 'box1',
        kind: 'mesh',
        frameId: 'world',
        params: { primitive: 'box', size: [1, 1, 1] },
      }],
    })
    expect(doc.entities[0]?.kind).toBe('mesh')
  })

  it('fails loud on missing version', () => {
    expect(() => parseSceneDocument({ entities: [] })).toThrow(/SceneDocument parse failed/)
  })

  it('fails loud on duplicate entity ids', () => {
    expect(() => parseSceneDocument({
      version: 1,
      entities: [
        { id: 'a', kind: 'axes' },
        { id: 'a', kind: 'group' },
      ],
    })).toThrow(/duplicate/)
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `pnpm --filter @neuravoxel/aitopo-scene3d exec vitest run tests/scene-document.spec.ts`

- [ ] **Step 3: Implement schema + parse**

Mirror root `parseDocument` style: Zod `safeParse`, first-issue path in error message `SceneDocument parse failed at …`. After schema success, assert unique entity ids and unique frame ids; unknown `parentId` fails loud.

Identity pose helper for defaults when a frame omits nothing (frames always require `pose` in schema).

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Offer commit** — `feat(scene3d): parse SceneDocument`

---

### Task 3: applyScenePatch + invert

**Files:**
- Create: `packages/scene3d/src/protocol/patch.ts`
- Create: `packages/scene3d/src/protocol/invert.ts`
- Modify: `packages/scene3d/src/protocol/schema.ts` (patch schemas)
- Modify: `packages/scene3d/src/protocol/index.ts`
- Create: `packages/scene3d/tests/scene-patch.spec.ts`

**Interfaces:**
- Consumes: `SceneDocument`, parse helpers
- Produces:
  - `applyScenePatch(doc: SceneDocument, patch: unknown): SceneDocument`
  - `invertSceneOp(before: SceneDocument, op: ScenePatchOp): ScenePatchOp | ScenePatchOp[]`
  - `invertScenePatch(before: SceneDocument, patch: ScenePatch): ScenePatchOp[]`
  - Ops: `addEntity` | `updateEntity` | `removeEntity` | `upsertFrame` | `removeFrame` | `setCamera` | `setLayer`

- [ ] **Step 1: Write failing patch/invert tests**

```ts
import { describe, expect, it } from 'vitest'
import {
  applyScenePatch,
  invertScenePatch,
  parseSceneDocument,
} from '../src/protocol/index.ts'

const empty = () => parseSceneDocument({ version: 1, entities: [] })

describe('applyScenePatch', () => {
  it('adds and removes an entity', () => {
    let doc = empty()
    doc = applyScenePatch(doc, {
      ops: [{ op: 'addEntity', entity: { id: 'e1', kind: 'axes' } }],
    })
    expect(doc.entities).toHaveLength(1)
    doc = applyScenePatch(doc, { ops: [{ op: 'removeEntity', id: 'e1' }] })
    expect(doc.entities).toHaveLength(0)
  })

  it('updateEntity merges params shallowly', () => {
    let doc = applyScenePatch(empty(), {
      ops: [{ op: 'addEntity', entity: { id: 'e1', kind: 'mesh', params: { primitive: 'box' } } }],
    })
    doc = applyScenePatch(doc, {
      ops: [{ op: 'updateEntity', id: 'e1', patch: { params: { primitive: 'sphere' } } }],
    })
    expect(doc.entities[0]?.params).toEqual({ primitive: 'sphere' })
  })

  it('invert round-trips addEntity', () => {
    const before = empty()
    const patch = { ops: [{ op: 'addEntity' as const, entity: { id: 'e1', kind: 'axes' as const } }] }
    const inverse = invertScenePatch(before, patch)
    const after = applyScenePatch(before, patch)
    const restored = applyScenePatch(after, { ops: inverse })
    expect(restored.entities).toEqual(before.entities)
  })
})
```

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement apply + invert**

Immutable updates via `structuredClone` or shallow copy patterns like root `applyPatch`. Fail loud on missing ids for update/remove. `upsertFrame` replaces by id. `setLayer` upserts layer record by id. `setCamera` replaces `camera`.

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Offer commit** — `feat(scene3d): SceneDocument patch and invert`

---

## Chunk 3: Transform tree + scene state

### Task 4: TransformTree

**Files:**
- Create: `packages/scene3d/src/model/transform-tree.ts`
- Create: `packages/scene3d/src/model/math.ts` (quat/mat helpers, or thin wrappers)
- Create: `packages/scene3d/tests/transform-tree.spec.ts`

**Interfaces:**
- Consumes: `SceneFrame`, `Pose`
- Produces:
  - `class TransformTree { static fromFrames(frames: readonly SceneFrame[]): TransformTree; worldMatrix(frameId: string): Float64Array /* 16 */; poseInWorld(frameId: string): Pose }`
  - Missing frame id throws; cycles throw at build time

- [ ] **Step 1: Failing tests**

```ts
import { describe, expect, it } from 'vitest'
import { TransformTree } from '../src/model/transform-tree.ts'

const I = { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }

describe('TransformTree', () => {
  it('composes child translation', () => {
    const tree = TransformTree.fromFrames([
      { id: 'world', pose: I },
      { id: 'base', parentId: 'world', pose: { ...I, position: { x: 1, y: 0, z: 0 } } },
      { id: 'tip', parentId: 'base', pose: { ...I, position: { x: 0, y: 2, z: 0 } } },
    ])
    const pose = tree.poseInWorld('tip')
    expect(pose.position.x).toBeCloseTo(1)
    expect(pose.position.y).toBeCloseTo(2)
  })

  it('throws on cycle', () => {
    expect(() => TransformTree.fromFrames([
      { id: 'a', parentId: 'b', pose: I },
      { id: 'b', parentId: 'a', pose: I },
    ])).toThrow(/cycle/)
  })
})
```

- [ ] **Step 2: Run — FAIL**

- [ ] **Step 3: Implement** — build adjacency; DFS detect cycles; cache world matrices. Default: if `frames` empty, treat `world` as identity so entities with omitted `frameId` resolve.

- [ ] **Step 4: Run — PASS**

- [ ] **Step 5: Offer commit** — `feat(scene3d): TransformTree`

---

## Chunk 4: Extension + Renderer seams

### Task 5: Extension registry + NullRenderer + built-ins

**Files:**
- Create: `packages/scene3d/src/render/types.ts`
- Create: `packages/scene3d/src/render/null-renderer.ts`
- Create: `packages/scene3d/src/extension/types.ts`
- Create: `packages/scene3d/src/extension/registry.ts`
- Create: `packages/scene3d/src/extension/group.ts`
- Create: `packages/scene3d/src/extension/axes.ts`
- Create: `packages/scene3d/src/extension/mesh.ts`
- Create: `packages/scene3d/src/extension/instances.ts`
- Create: `packages/scene3d/src/model/scene-state.ts`
- Create: `packages/scene3d/tests/extension-registry.spec.ts`

**Interfaces:**
- Consumes: `SceneDocument`, `TransformTree`
- Produces:

```ts
interface Renderer {
  mount(el: HTMLElement): void
  resize(width: number, height: number): void
  beginFrame(): void
  endFrame(): void
  dispose(): void
}

interface ExtensionContext {
  readonly renderer: Renderer
  readonly tree: TransformTree
  /** Adapter-private handle bag; typed as unknown at public seam */
  readonly gpu: unknown
}

interface Renderable {
  readonly entityId: string
  sync(entity: SceneEntity, ctx: ExtensionContext): void
  dispose(): void
  /** Optional pick token; host maps token → entityId */
  pickId?: number
}

interface SceneExtension {
  readonly claimedKinds: readonly string[]
  create(entity: SceneEntity, ctx: ExtensionContext): Renderable
}

class ExtensionRegistry {
  constructor(extensions: readonly SceneExtension[])
  syncDocument(doc: SceneDocument, ctx: ExtensionContext): void
  disposeAll(): void
  entityIdForPickId(pickId: number): string | undefined
}
```

`NullRenderer` records `mount`/`beginFrame`/`endFrame`/`dispose` call counts for tests. Built-in extensions under NullRenderer create Renderables that only store last synced entity (no GPU).

`MeshExtension` params (phase 1): `{ primitive: 'box' | 'sphere', size?: [number, number, number], radius?: number, uri?: string }`. URI path no-ops under NullRenderer; Three path loads via AssetLoader in Task 7.

`InstancesExtension` params: `{ primitive: 'box' | 'sphere', poses: Pose[] }` (instance local poses).

- [ ] **Step 1: Failing test — registry routes kinds and drops unknown**

```ts
it('syncs axes and ignores unknown kinds', () => {
  const registry = new ExtensionRegistry([
    new GroupExtension(),
    new AxesExtension(),
    new MeshExtension(),
    new InstancesExtension(),
  ])
  const doc = parseSceneDocument({
    version: 1,
    entities: [
      { id: 'a', kind: 'axes' },
      { id: 'u', kind: 'point_cloud' },
    ],
  })
  const renderer = new NullRenderer()
  registry.syncDocument(doc, { renderer, tree: TransformTree.fromFrames([]), gpu: null })
  expect(registry.debugRenderableIds()).toEqual(['a'])
})
```

Expose `debugRenderableIds()` as package-internal or test-only method on the registry (ok for phase 1; do not export from public `index.ts`).

- [ ] **Step 2: Implement minimal registry + extensions + NullRenderer**

- [ ] **Step 3: Tests PASS**

- [ ] **Step 4: Offer commit** — `feat(scene3d): extension registry and null renderer`

---

## Chunk 5: SceneHost

### Task 6: SceneHost load / apply / events (headless)

**Files:**
- Create: `packages/scene3d/src/host/scene-host.ts`
- Create: `packages/scene3d/src/projection/types.ts`
- Create: `packages/scene3d/src/projection/noop.ts`
- Modify: `packages/scene3d/src/index.ts`
- Create: `packages/scene3d/tests/scene-host.spec.ts`

**Interfaces:**
- Consumes: protocol, registry, NullRenderer/ThreeRenderer, MessageProjection
- Produces:

```ts
type SceneHostEvent =
  | { type: 'selectionChanged'; ids: readonly string[] }
  | { type: 'hoverChanged'; id: string | null }
  | { type: 'cameraChanged'; camera: SceneCamera }
  | { type: 'error'; message: string; cause?: unknown }

interface SceneHostOptions {
  extensions?: readonly SceneExtension[]
  renderer?: Renderer
  projection?: MessageProjection
}

class SceneHost {
  constructor(options?: SceneHostOptions)
  mount(el: HTMLElement): void
  load(doc: SceneDocument): void
  apply(patch: unknown): void
  setCamera(camera: SceneCamera): void
  getDocument(): SceneDocument
  getSelection(): readonly string[]
  setSelection(ids: readonly string[]): void
  on(handler: (e: SceneHostEvent) => void): () => void
  /** Reserved Studio seam */
  projectMessage(msg: MessageEvent): void
  destroy(): void
}
```

Default extensions: the four built-ins when `extensions` omitted. Default renderer in Node/tests: `NullRenderer`. Default projection: `NoopMessageProjection`.

`projectMessage` calls `projection.project(msg)` → if ops non-empty, `apply({ ops })`.

- [ ] **Step 1: Failing host tests (happy-dom or minimal HTMLElement stub)**

Use vitest `environment: 'happy-dom'` for this file only, or pass a plain `{ appendChild() {}, clientWidth: 800, clientHeight: 600 } as HTMLElement` if NullRenderer does not touch DOM APIs beyond mount storage.

```ts
it('load then apply updates document and keeps selection API', () => {
  const host = new SceneHost({ renderer: new NullRenderer() })
  host.mount(document.createElement('div'))
  host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
  host.setSelection(['a'])
  expect(host.getSelection()).toEqual(['a'])
  host.apply({ ops: [{ op: 'removeEntity', id: 'a' }] })
  expect(host.getDocument().entities).toHaveLength(0)
  host.destroy()
})

it('projectMessage with noop does not throw', () => {
  const host = new SceneHost({ renderer: new NullRenderer() })
  host.mount(document.createElement('div'))
  host.load(parseSceneDocument({ version: 1, entities: [] }))
  host.projectMessage({ topic: '/x', schemaName: 'demo', receiveTime: 0, message: {} })
  host.destroy()
})
```

- [ ] **Step 2: Implement SceneHost** — on `load`/`apply`, rebuild TransformTree + `registry.syncDocument`. Emit `selectionChanged` when selection changes. `destroy` disposes registry + renderer and clears listeners.

- [ ] **Step 3: PASS**

- [ ] **Step 4: Offer commit** — `feat(scene3d): SceneHost load/apply and projection stub`

---

## Chunk 6: Three adapter + camera + pick

### Task 7: ThreeRenderer + AssetLoader + orbit + pick

**Files:**
- Create: `packages/scene3d/src/render/three/three-renderer.ts`
- Create: `packages/scene3d/src/render/three/asset-loader.ts`
- Create: `packages/scene3d/src/host/camera-orbit.ts`
- Create: `packages/scene3d/src/host/picker.ts`
- Modify: built-in mesh/axes/instances extensions to branch on `gpu` three bag when present
- Create: `packages/scene3d/tests/three-renderer.spec.ts` (skip or soft-skip if WebGL unavailable)
- Create: `packages/scene3d/tests/camera-orbit.spec.ts`

**Interfaces:**
- Consumes: `Renderer`, extensions
- Produces: `ThreeRenderer`, `createDefaultAssetLoader()`, orbit wiring inside `SceneHost` when renderer is Three

Three bag (`gpu`) shape (internal, not exported):

```ts
interface ThreeGpu {
  scene: unknown // THREE.Scene
  registerPickObject(entityId: string, object: unknown): void
  unregisterPickObject(entityId: string): void
}
```

`ThreeRenderer.mount` creates canvas, WebGLRenderer, Scene, PerspectiveCamera. `beginFrame`/`endFrame` render. Only files under `src/render/three/` may `import from 'three'`.

Orbit: pointer drag changes azimuth/elevation; wheel changes radius; emits `cameraChanged` with serializable `SceneCamera`.

Pick: on pointer move/click, raycast registered objects; honor entity/layer `pickable === false` and `visible === false`. Update hover/selection accordingly.

AssetLoader:

```ts
interface AssetLoader {
  loadGltf(uri: string): Promise<unknown> // opaque root object
}
```

Mesh with `params.uri` requests load; on failure host emits `{ type: 'error', message }`.

- [ ] **Step 1: Unit-test orbit math without WebGL**

```ts
it('orbitDrag updates azimuth', () => {
  const cam = createOrbitState({
    target: { x: 0, y: 0, z: 0 },
    position: { x: 0, y: 0, z: 5 },
  })
  const next = orbitDrag(cam, { dx: 10, dy: 0 })
  expect(next.position.x).not.toBeCloseTo(cam.position.x)
})
```

- [ ] **Step 2: Implement orbit helpers + ThreeRenderer + wire SceneHost pointer handlers when `renderer instanceof` check is replaced by capability flag `renderer.capabilities?.picking === true`** (avoid instanceof across packages; add optional `capabilities` on Renderer).

- [ ] **Step 3: Manual / conditional WebGL test** — if `WebGLRenderingContext` missing, `it.skip`. Otherwise mount, load one axes entity, call `resize`, `destroy` without throw.

- [ ] **Step 4: Offer commit** — `feat(scene3d): Three renderer, orbit camera, picking`

---

## Chunk 7: Experiment host + note promotion

### Task 8: `experiments/scene3d-host` static demo

**Files:**
- Create: `experiments/scene3d-host/package.json`
- Create: `experiments/scene3d-host/index.html`
- Create: `experiments/scene3d-host/main.ts`
- Create: `experiments/scene3d-host/scene.json`
- Create: `experiments/scene3d-host/vite.config.ts`
- Create: `experiments/scene3d-host/README.md`

**Interfaces:**
- Consumes: public `SceneHost`, `parseSceneDocument`, built-in extensions (defaults)
- Produces: runnable Vite app (port e.g. 5190)

`scene.json`: world frame, one `axes`, one `mesh` box, one `instances` row of 3 boxes, camera orbit pose.

README: throwaway-or-long-lived experiment; not Studio; how to run `pnpm install && pnpm dev`.

Wire dependency via `"@neuravoxel/aitopo-scene3d": "workspace:*"` if workspace protocol works from experiments; otherwise relative Vite alias to `../../packages/scene3d/src/index.ts`.

- [ ] **Step 1: Create experiment app files**

- [ ] **Step 2: Run `pnpm dev` and verify canvas shows box + axes (manual)**

- [ ] **Step 3: Offer commit** — `feat(scene3d): experiment host for static SceneDocument`

---

### Task 9: Promote Agent Note + package README polish

**Files:**
- Move/promote: `.agents/notes/proposed/architecture/2026-12-05-scene3d-engine-library.md` → `implemented/architecture/` (and `.zh.md`)
- Rewrite: Proposal → Decision (present tense); fold Acceptance/Risks → Consequences
- Modify: `packages/scene3d/README.md` if API drifted
- Optional: one-line pointer in root `README.md` under Design (sibling package) — only if it helps discovery without implying Wave N

- [ ] **Step 1: Promote note pair; repair inbound links (spec link from this plan already uses proposed path — update plan link only if required by doc-references; prefer updating the plan’s Spec path to `implemented/` in the same change)**

- [ ] **Step 2: `pnpm run doc-sync` PASS**

- [ ] **Step 3: `pnpm --filter @neuravoxel/aitopo-scene3d test` and `typecheck` PASS; root `pnpm test` still PASS (untouched)**

- [ ] **Step 4: Offer commit** — `docs(scene3d): mark Scene3D engine library implemented`

---

## Spec coverage self-check

| Spec requirement | Task |
|---|---|
| Sibling package `packages/scene3d` | 1 |
| `SceneHost` mount/load/apply/setCamera/on/destroy | 6, 7 |
| Independent SceneDocument + quaternion pose | 2 |
| Patch ops + invert | 3 |
| TransformTree / frames | 4 |
| Extension + Renderable; built-in kinds | 5 |
| Three adapter hidden; no three on public API | 1 README, 7 |
| AssetLoader seam | 7 |
| Orbit + pick/hover/selection + error events | 6, 7 |
| MessageProjection interface + stub | 6 |
| Minimal static demo host | 8 |
| No GraphDocument coupling / no Studio / no Wave N | Global + README |
| Promote architecture note when shipped | 9 |

## Placeholder scan

No TBD/TODO steps; types and test snippets are concrete. Pose field name locked as `orientation` (quaternion).

## Type consistency

- Document parse: `parseSceneDocument`
- Patch: `applyScenePatch` / `invertScenePatch` / `ScenePatch` / `ScenePatchOp`
- Host events: `selectionChanged` | `hoverChanged` | `cameraChanged` | `error`
- Camera mode: `'orbit'` only in phase 1
