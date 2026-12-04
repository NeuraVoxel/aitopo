# Agent Note: Dual render mode with Presenter mapping (2D / 3D)

Status: implemented

## Problem

aitopo 是 Canvas2D 拓扑引擎（`GraphDocument` / Patch / Scene / Views / `Renderer`）。产品方向需要在同一套拓扑词汇——Node、Edge、Group、SubNetwork——之上形成三层栈（几何 → 拓扑中间层 → ADAS 等业务），并支持在**同一份文档**上切换 2D / 3D 表现。若 3D 只能讲 `Node`，或再叉出第二份 Scene3D 文档，要么挡掉 ADAS 向视觉（Cube、车辆 mesh、车道带），要么双倍写作成本。原设计已预留可注入 `Renderer` 与后续 WebGL（[design](../../../../docs/2026-09-07-aitopo-design.md)；[performance roadmap Wave N](../../proposed/architecture/2026-09-11-performance-roadmap.md)），但 Wave N 的目标是**大图 2D 吞吐**，不是维度模式切换，也不是业务 Presenter 注册表。

## Decision

落地 **单一 `GraphDocument` 真源**、**`Network.setRenderMode('2d' | '3d')`**、**`PresentationRegistry`**（几何默认 + 业务 `type`/`kind` 覆盖）、加法字段 **`pose` / `size3` / `camera3`**、经可选 peer **`three`** 的 WebGL（`src/render/webgl/`，包导出 `./webgl`），以及 `demo/lib/install-adas.ts` 中的 ADAS `install*` 范例（WebGL catalog 样本）。

### 分层栈

```
业务层 (ADAS / …)       kind、主题、资源、install(network)、工厂
        │
中间层 (aitopo)         GraphDocument / Patch / Event / Scene / 逻辑 View
                        PresentationRegistry + Network.setRenderMode
        │
几何后端                Canvas2DRenderer  |  WebGLRenderer (Cube / 折线 / 框)
```

- Presenter 查找键：node → `type`；edge → `kind ?? 'edge'`；group → `kind ?? 'group'`。
- Cube 等名称只出现在 Presenter / WebGL，不进入与 `GraphNode` 并列的协议类型。
- `createWebGLRenderer` 由宿主注入；Network 不静态 import `three`。
- 3D 拾取：WebGL renderer 的 `hitTestScreen3d`（缺失则失败要响）。
- Pose 同步：patch `pose` 镜像 `x/y`；已有 pose 时 patch `x/y` 更新 `pose.x/y`；`pose: null` 清除。
- 轨道相机：`OrbitCameraInteraction` + session `getCamera3` / `setCamera3`（load 时可用文档 `camera3` 播种）。
- ADAS：`demo/lib/install-adas.ts` 的 `installAdas(network)` 注册 vehicle/lane 覆盖（WebGL demo 分组）。

### Implementation plan

[`.agents/plans/2026-12-04-render-mode-presenter-stack.md`](../../../plans/2026-12-04-render-mode-presenter-stack.md)

## Alternatives considered

- **同一文档、仅双 Renderer（3D 里每个 Node 都画成盒子）：** 否决 — 切换成本最低，但 ADAS kind 无法摆脱 Node 词汇。
- **双文档（TopoDoc + Scene3DDoc）再同步：** 否决 — 违背「一份数据」。
- **强迫 3D API 只用 Node 命名：** 否决 — 视觉层可用 Cube 等，并用稳定 id/kind 映射。
- **仅几何 Presenter（无业务覆盖）：** 否决 — 不够支撑 ADAS；已选几何默认 **加** 业务覆盖（C）。
- **仅语义 Presenter（无几何 fallback）：** 否决 — 未 `install*` 时无法演示 mode 切换。
- **把本提案当成性能 Wave N：** 否决 — 问题不同；交叉引用，不取代路线图。

## Consequences

- 需要 3D 的宿主传入 `@neuravoxel/aitopo/webgl`（或 `src/render/webgl`）的 `createWebGLRenderer`，并安装可选 `three` peer。
- 2D 绘制路径不变（ViewSet → Canvas2DRenderer）；Presenter 槽位用于注册与 3D resolve。
- mode 切换时自动替换 PanZoom ↔ Orbit 仍由宿主组合（已导出 `OrbitCameraInteraction`）。
- Path / ShapeNode 的 3D 绘制延后（WebGLRenderer v1 为 no-op）。
- 与 Canvas2D 性能 Waves J–M / Wave N 正交。
- WebGL 渐进样本位于 `demo/samples/webgl/`；旧 `experiments/adas-presenters/` spike 仅保留 README 指针。
- 产品形态、协议/Presenter 硬线、3D 保真度档位（G/B/E）与双模后端目标（统一 WebGL + 投影；Canvas2D 仅纯 2D 宿主）锁定于 [可行性与边界](2026-12-04-dual-render-feasibility-bounds.zh.md)。本笔记中的 Canvas2DRenderer ↔ WebGLRenderer 互换对双模宿主仅为**过渡**；目标 Runtime 见 [统一 WebGL Runtime](2026-12-04-unified-webgl-runtime.zh.md)。

## Testing

- `pnpm exec vitest run --config vitest.config.ts tests/graph-pose.spec.ts tests/presentation-registry.spec.ts tests/render-mode.spec.ts tests/webgl-renderer.spec.ts tests/webgl-hit.spec.ts tests/move-node-pose.spec.ts tests/install-adas.spec.ts`
- `pnpm run typecheck`
- `pnpm run doc-sync`
