# Agent Note: Unified WebGL runtime + vertical install packs

Status: implemented

## Problem

双模产品方向已锁定：一个 WebGL 后端，正交 ↔ 透视投影；Canvas2D 留给纯 2D 宿主（[可行性与边界](2026-12-04-dual-render-feasibility-bounds.zh.md)）。若没有 Runtime 形态与垂直包契约，机房 / ADAS / 机器人宿主要么加深 Canvas2D↔WebGL 混挂，要么 fork 第二套 Network，要么把领域类型塞进 `GraphDocument`。

## Decision

**一个仓库、同一套 `Network` / Protocol 管理面。** 绘制管线按宿主类别分叉。**一个 npm 包、两个 export 入口。** 业务靠 **垂直 `install*` 包** 生长。

### 共享管理

- `GraphDocument` / `GraphPatch` / invert / schema
- `Network` 会话 API：load、apply、选中、事件、history 边界
- 逻辑 `GraphScene`
- `PresentationRegistry` + `install*(network)`（`registerByKind` / `setDefaultByKind`）

### 绘制管线

| 宿主类别 | 管线 |
|----------|------|
| **纯 2D** | ViewSet + DirtyAccumulator + Canvas2DRenderer |
| **双模** | `NetworkOptions.createWebGLRuntime` → **WebGLRuntime**（SceneSync + CameraRig + Pick）；`setRenderMode` 只切换 ortho ↔ perspective |

未传 Runtime 时，过渡期仍可用 `createWebGLRenderer` 做 Canvas2D↔WebGL 互换（[Presenter 栈](2026-12-04-render-mode-presenter-stack.zh.md)）。

### WebGLRuntime（已交付缝）

- 模块：`src/render/webgl/runtime/`，经 `@neuravoxel/aitopo/webgl` 导出
- **SceneSync** — 文档 → 按 id 稳定 mesh；`updatePose` 热路径
- **CameraRig** — ortho ↔ perspective；会话 `camera3`
- **PickAdapter** — 射线 / stub → 文档 id
- **createRuntimeRendererBridge** — 无完整 WebGLRenderer 绘制时的最小 `Renderer`
- Network：`getWebGLRuntime()`；load 同步 Runtime；`setCamera3` 转发 Runtime

### PresentationRegistry

- Kind 主键：`registerByKind` / `setDefaultByKind` / `unregisterByKind`
- 保留 mode 作用域 `register` / `setDefault` 供过渡 demo
- 解析：kind 覆盖 → mode 覆盖 → kind 默认 → mode 默认 → 占位
- 传入 `createWebGLRuntime` 时安装 `installGeometricWebglDefaults`

### 垂直包

- ADAS 范例：`demo/lib/install-adas.ts` + catalog `demo/samples/webgl/`（`webgl-adas` 等）
- WebGL 渐进课程：Elements → Projection → Verticals → Flows（侧栏 **WebGL**）
- 引擎永不 import 垂直包

### 分发

- `@neuravoxel/aitopo` + `./webgl`；`three` optional peer
- 不拆第二个 npm 名 / 不强制双 IIFE

### Implementation plan

[`.agents/plans/2026-12-04-unified-webgl-runtime.md`](../../../plans/2026-12-04-unified-webgl-runtime.md)

## Alternatives considered

- **长期双模 = 互换 Canvas2D 与 WebGL 绘制后端：** 否决 — 两套拾取/生命周期；正交投影已覆盖「2D」。
- **强迫 WebGL 走 ViewSet dirty-rect：** 否决 — SceneSync 才是 WebGL 失效模型。
- **fork 第二套 Network / 文档栈：** 否决 — 会话/编辑/垂直包成本双倍。
- **两个 npm 包或强制双构建产物：** 否决 — 单包 + `./webgl`。
- **立即退役 Canvas2D：** 否决 — 纯 2D 宿主保留 dirty-rect、无需 `three`。
- **把 Rack/Vehicle/Robot 升成协议类型：** 否决 — 垂直 kind + Presenter。

## Consequences

- 双模宿主传入 `createWebGLRuntime`（通常同时传 `createWebGLRenderer` 做完整 GL 绘制）。
- 纯 2D 宿主不传 Runtime；Canvas2D 路径与性能 Waves 不变。
- Registry 双读让旧的 mode 作用域 install 在迁移期仍可用。
- 官方渐进 catalog：`demo/samples/webgl/`（侧栏 **WebGL**）；机房/机器人暂为 stub，待垂直包加深。
- 与 [性能路线图 Wave N](../../proposed/architecture/2026-09-11-performance-roadmap.zh.md) 正交。
- 完整 Presenter 驱动 SceneSync 绘制（取代 WebGLRenderer.draw*）与 Path 挤出仍为后续工作。

## Testing

- `pnpm exec vitest run --config vitest.config.ts tests/webgl-runtime.spec.ts tests/scene-sync-pose.spec.ts tests/presentation-registry-kind.spec.ts tests/render-mode.spec.ts tests/webgl-hit.spec.ts tests/install-adas.spec.ts tests/presentation-registry.spec.ts`
- `pnpm run typecheck`
- `pnpm run doc-sync`
