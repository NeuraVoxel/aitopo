# Agent Note: Leafer rendering ADAS Map — feasibility

Status: implemented

## Problem

ADAS Map（[`demo/samples/adas/map.ts`](../../../../demo/samples/adas/map.ts)）由 aitopo `Network` 绘制。LeaferJS 已作为画布引擎参考入库（[vendor LeaferUI](../process/2026-11-27-vendor-leafer-ui.md)），于是需要评估 Map 能否 / 应否改用 Leafer 以改善 pan/zoom 或道路观感。

## Decision

**用 Leafer 画 Map 的视觉层可行；把 Leafer 做成官方 Map 宿主不可行。**

- Leafer 足以绘制 Map 的 Path / ShapeNode / Node 几何（S 弯 ribbon、路口垫、停止线、人行道 / 停车场 / PUDO / roadblock、带朝向的 ego），并用 Group 分层与自带视口平移缩放。
- Map 仍走 aitopo：与其它 ADAS 样本共用 GraphDocument、Layer、successor Edge、PropertyPanel、`ADAS_*` 主题。
- `src/` 与 `demo/` 仍不得 import Leafer，也不得抄 Leafer 公开 API 名（[vendor/README.md](../../../../vendor/README.md)、[AGENTS.md](../../../../AGENTS.md)）。
- Throwaway spike **已批准并落在** [`experiments/leafer-adas-map/`](../../../../experiments/leafer-adas-map/)（独立 `package.json` + `leafer-ui`；不进 demo registry）。对比结束后可删除该目录。

原语对照（spike 尺度）：GraphPath → Leafer Path；ShapeNode ribbon → 闭合 Path；方框 → Box+Text；ego `angle` → Group `rotation` 绕后轴（`around` = Map `angleAnchor`），并手绘 axle-frame + heading（对齐 `DEMO_EGO_AXLE_FRAME_IMAGE`）；面板 → Group；successor Edge → 直线 Path + 箭头（SD 虚线 link、HD 青色 lane_successor + lane_end 锚点）。

## Alternatives considered

- **Throwaway Leafer spike：** 接受为 `experiments/leafer-adas-map/` 一次性实验 — 不是 demo 目录行，也不是 `src/` 依赖。
- **政策豁免的并行「Map (Leafer)」demo host：** 现阶段否决 — 选中/主题/布局双套胶水，对 ADAS 内容收益小；须先改写 Leafer vendor 笔记。
- **用 Leafer 替换 aitopo 渲染 Map：** 否决 — 与 twaver clean-room 权威冲突；Map 不是性能热点；会把 Map 从共用 ADAS Network shell 拆开。

## Consequences

- Map 观感继续在 aitopo 几何 / chrome 内打磨（`map.ts` 已参数化 spine）。
- 引擎提案仍可引用 Leafer 的无限画布*思路*；不得把本 Map 样本当作已采纳 Leafer 的先例。
- Spike 在 [vendor LeaferUI](../process/2026-11-27-vendor-leafer-ui.md) 被新政策笔记取代之前，不得进入 `src/` 与 demo registry。
- 运行 spike：`cd experiments/leafer-adas-map && pnpm install && pnpm dev`。

## Testing

- 对本笔记对跑 `pnpm run doc-sync`。
- 手工：官方 ADAS Map 仍经 aitopo；Leafer spike 为独立 Vite 应用（端口 5188）。
