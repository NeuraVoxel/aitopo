# Agent Note: Scene3D engine library (Approach C)

Status: implemented

## Problem

业务宿主需要面向数字机房、ADAS 可视化等场景的 3D 场景引擎（twaver 3D / Hightopo 一类），并最终走向 Foxglove 式 Studio（Player、channel、多 Panel 布局）。当前 aitopo 是 Canvas2D 拓扑引擎：`GraphDocument` / Patch / Events、`Network`、可插拔 2D `Renderer`。若把 mesh、坐标帧树与时序消息投影硬塞进该文档，会破坏 2D 契约。宿主也缺少一块深且可嵌入的 3D 库表面：隐藏 WebGL 栈，并为日后 Studio 预留消息→可渲染物接缝，同时第一期不交付 Player/WS。

## Decision

仓库交付 **兄弟引擎库**（方案 C）：中立场景图先行；Three.js 藏在 `packages/scene3d/src/render/three/` 的 renderer adapter 后；Foxglove 式 Extension；Studio 与业务竖切后置。根包 [`src/`](../../../../src/) **不** 扩展 `GraphDocument`，也 **不** 替换 2D `Network`。本库 **不是** [2D 性能路线图](../../proposed/architecture/2026-09-11-performance-roadmap.md) 的 Wave N（拓扑 WebGL）；该路线图仍是 Topo2D 的 Canvas2D 扩容计划。

### Package boundary and public API

- 包：`packages/scene3d`，npm 名 `@neuravoxel/aitopo-scene3d`。
- 线协议细节见 [SceneDocument 解析](../feature/2026-12-05-scene3d-scene-document-parse.zh.md)、[patch 应用/invert](../feature/2026-12-05-scene3d-scene-patch-invert.zh.md)；Three 适配器见 [three-renderer 特性笔记](../feature/2026-12-05-scene3d-three-renderer.zh.md)。
- 静态 demo：`experiments/scene3d-host`（Vite，非 Studio 壳）。

| Decision | Choice |
|---|---|
| Phase-1 deliverable | 引擎库（`SceneHost` + document/patch + extensions + renderer adapter） |
| End state | Foxglove 式 Studio；3D Panel 挂载本引擎 |
| First vertical | 中立场景图（`group` / `mesh` / `instances` / `axes`）；机房与 ADAS 作为后续 extension |
| Relation to Canvas2D | 兄弟引擎；仅共享设计习惯 |
| Render backend | Three.js 作为首个 adapter；公共 API 不泄漏 `three` 类型 |

```ts
const host = new SceneHost({ renderer: new ThreeRenderer() })
host.mount(el)
host.load(parseSceneDocument(json))
host.apply(patch)
host.setCamera(modeOrPose)
host.on(event => { /* selectionChanged | hoverChanged | cameraChanged | error */ })
host.destroy()
```

`SceneHost` 默认内置 extension（`GroupExtension`、`AxesExtension`、`MeshExtension`、`InstancesExtension`）与 `NullRenderer`；调用方传入 `ThreeRenderer` 后才走 WebGL。一期公共 API 之外：Player、WebSocket、MCAP、topic 订阅；业务 kind；包入口上的 `three`；与 `GraphDocument` 自动同步。

内部流：`SceneDocument` + `applyScenePatch` → 坐标帧树 → extension 注册表 → `Renderer` adapter → 交互。

### SceneDocument / Patch

独立文档（不是 `GraphDocument`）：

- `frames` — 坐标帧树；默认根 `world`
- `layers` — 可见性 / 可拾取开关
- `entities` — `{ id, kind, frameId?, layerId?, pose?, visible?, pickable?, params?, data? }`
- `camera?` — 可序列化相机快照
- `meta?` — 标题、单位（默认 `m`）

内置 `kind`：`group`、`mesh`、`instances`、`axes`。核心忽略未知 kind，仅由已注册 extension 认领。`params` 归 kind 所有；`data` 为渲染器永不读取的业务袋。

Patch 操作（批量 + 可 invert）：`addEntity` / `updateEntity` / `removeEntity`；`upsertFrame` / `removeFrame`；`setCamera`；`setLayer`。公共 API：`applyScenePatch`、`invertScenePatch`、`invertSceneOp`。

写入同一文档的两条路径：

1. 声明式 — `load` / `apply`（编辑器、静态布局）。
2. 投影（预留）— `MessageProjection` 将 `{ topic, schema, message }` 映为 ops；一期只交付 `NoopMessageProjection`。

线格式 pose：`position` + `orientation`（四元数）；不另开 euler 线格式。

### Extension / Renderable / Three adapter

对齐 Foxglove ThreeDeeRender 的拆法：核心拥有帧循环、文档、拾取仲裁与相机；**extension** 拥有按 kind 的 GPU 对象。

```text
SceneHost
  ├─ Document + TransformTree
  ├─ Extension[]  ──认领 kind──► Renderable map
  ├─ Renderer (ThreeRenderer adapter)
  └─ Interaction (pick / select / camera)
```

`ThreeRenderer` 在 `render/three/`；测试用 `NullRenderer`。`mesh` 的 glTF URI 经 `createDefaultAssetLoader()` / `AssetLoader` 注入缝加载。

### Interaction, camera, events

`Renderer.capabilities.picking` 为真时启用 orbit 拖拽与滚轮缩放；hover/click 更新宿主选择集；layer/entity `pickable: false` 跳过命中。

事件：`selectionChanged`、`hoverChanged`、`cameraChanged`、`error`。场景变更只走 `apply`。

`setCamera` 接受 mode `orbit` 与 pose/target；文档 `camera` 为 `load`/导出的可序列化快照。

### Seam to future Studio and relation to Canvas2D

```text
Future Studio
├── Panel Topo2D  →  @neuravoxel/aitopo           (GraphDocument)
├── Panel Scene3D →  @neuravoxel/aitopo-scene3d   (SceneDocument)
└── Player / channels / layout / MCAP·WS          (引擎之外)

Phase 1：Scene3D 引擎库已交付；demo 在 experiments/scene3d-host
```

### Phase-1 scope delivered vs deferred

**已交付：** 脚手架、`parseSceneDocument`/Zod、patch apply/invert、`SceneHost` 循环、`ThreeRenderer`、内置 extension、orbit 与 pick/hover/selection、`MessageProjection` 接口 + `NoopMessageProjection`、`experiments/scene3d-host`。

**仍在一期之外：** Studio、Player、MCAP、Foxglove WS；机房/ADAS kind；自研 WebGL；`GraphDocument` ↔ `SceneDocument` 转换；完整坐标帧 UI；物理；替代 2D Canvas Wave N。

## Alternatives considered

- **同一产品、GraphDocument + WebGL Renderer：** 拒绝 — 2D 拓扑字段无法在不破坏 AI/插件契约的前提下吸收帧、mesh 与时序投影；Studio 消息路径仍需要第二模型。
- **自研 WebGL 内核（twaver3d 级 rewrite）：** 一期拒绝 — 阻塞「业务可落地库」时间线；仅当 Three 无法满足可度量契约时再议。
- **一期做引擎 + 通信内核（Player/WS）：** 拒绝 — 拉宽首交付；投影接口足以让 Studio 后接。
- **一期做完整 Studio：** 拒绝 — 用户锁定引擎库先行。
- **机房或 ADAS 原语先行：** 拒绝 — 用户选择中立场景图；竖切做成 extension。
- **用本包满足 2D 性能 Wave N：** 拒绝 — Wave N 针对拓扑 Canvas2D 扩容；Scene3D 是兄弟产品面。仅交叉引用。

## Consequences

- EN/ZH 对位于 `.agents/notes/implemented/architecture/`；事实变更须通过 `pnpm run doc-sync`。
- 调用方只依赖 `@neuravoxel/aitopo-scene3d` 公共导出；`three` 为私有依赖。构建产物在 `packages/scene3d/lib/`（gitignore）。
- Three adapter 仍可能把 dispose/材质假设泄漏进 extension — `Renderable` 所有权与 dispose 契约在 extension 代码中保持明确。
- 一期仅四个内置 kind；点云/机柜等须等 extension 缝验证后再加。
- README 须持续标明 Scene3D 为兄弟引擎，而非拓扑 WebGL 后端（Wave N）。
- `MessageProjection` 在 Studio 落地前保持极小，避免腐烂成第二套 patch 语言。
- 依赖方在解析 `lib/` 导出前须对 scene3d 包执行 `pnpm build`（或 workspace 构建）。