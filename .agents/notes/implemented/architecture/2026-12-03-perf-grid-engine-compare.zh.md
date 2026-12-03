# Agent Note: Perf-grid 引擎对比（aitopo / twaver / Leafer）

Status: implemented

## Problem

引擎吞吐讨论（aitopo vs twaver vs LeaferUI）没有可入库、同拓扑的 Create/Clear 压测台。人或 agent 只能临时打开本地 twaver `Performance.html`，无法与 aitopo / Leafer 对齐指标。

## Decision

在 [`experiments/perf-grid/`](../../../../experiments/perf-grid/) 增加 throwaway Vite 应用（端口 **5189**）：复刻 Performance.html 的 N×N 网格场景，并一次只挂载一个引擎（aitopo `Network`、twaver `vector.Network`、Leafer viewport）。

- 共用拓扑：Row×Column 节点、`70px` 间距、水平+垂直邻接边；HUD 报 `createMs` / 双 rAF `paintMs` / 计数。
- 各引擎走自然 API（刻意不对称，文档写明）：aitopo 用真实 `GraphEdge`；twaver 保留 Performance.html 的 `paintBottom` 批量描边；Leafer 把连线并成一条 `Path`。
- twaver UMD 经 Vite 中间件从本地 SDK 提供（`/vendor/twaver.js`，可用 `TWAVER_JS` 覆盖）；缺文件只禁用 twaver Tab。
- `src/` 与 `demo/` 不得 import 本实验，也不得把 Leafer / twaver 公开 API 名抄进引擎。与 [vendor LeaferUI](../process/2026-11-27-vendor-leafer-ui.md)、[Leafer ADAS Map 可行性](2026-12-03-leafer-adas-map-feasibility.md) 互补。

## Alternatives considered

- **只扩展 demo 里的 Perf 样本：** 否决 — 那是纯节点网格，无法在 clean-room demo shell 里挂 twaver / Leafer。
- **三画布并排：** 否决 — 交互与计时互相干扰；Tab 重挂保证每次 Create 只有一条绘制路径。
- **三引擎都强制批量画线：** 否决 — 会低估 aitopo EdgeView 成本，并给 Leafer 造假 Edge；用公平性说明 + 自然 API 更清楚。

## Consequences

- 运行：`cd experiments/perf-grid && pnpm install && pnpm dev`。
- 对比结束后可删除该目录与本笔记对。
- 读数只在方法论上对齐，不是绝对排名；须结合实验 README 的 API 不对称表解读。
- 压测瘦身只用 document / `NetworkOptions`（不在 harness 里临时改引擎实现）。
- 缩放默认不限制（见 [viewport zoom range](2026-12-03-viewport-zoom-range.md)）；harness 不必再传 min/max。
- aitopo 压测为瘦身配置：`shadow: null`、选中/悬停 `glow: false`、无图标，边关闭 `flow/bundle/arrow`，`expandPartialDirty: false`。

## Testing

- 对本笔记对跑 `pnpm run doc-sync`。
- 手工：各 Tab Create 50×50；Clear 清空；`TWAVER_JS` 未设且文件缺失时 aitopo/Leafer 仍可用。
