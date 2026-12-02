# Agent Note: EdgeLabelSide `belowOrLeft`

Status: implemented

## Problem

`EdgeLabelSide` 已有 `aboveOrRight`（屏幕空间：水平段上方 / 竖直段右侧），但缺少镜像侧。正交闭环边的双标签需要稳定的屏幕对置；`pathLeft` / `pathRight` 会随行进方向在折角处翻转，作者无法写 `label2Side: "belowOrLeft"`（GraphDocument 解析直接失败）。

## Decision

为 `EdgeLabelSide` 增加 `belowOrLeft`：水平段 → 描边下方；竖直段 → 描边左侧。`labelSide` 与 `label2Side` 共用该枚举。`placeAlongPath` / `offsetCenter` 将其实现为 `aboveOrRight` 的严格镜像。默认值不变（`pathLeft` / `pathRight`）。

## Alternatives considered

- **继续只用 `path*` + `offsetY`：** 否决 — 正交折角处无法保持稳定的屏幕侧。
- **另开像素偏移轴：** 否决 — side 枚举已存在；补齐屏幕空间对称侧是最小改动。

## Consequences

- Skill / 反馈边可设 `labelSide: "aboveOrRight"` + `label2Side: "belowOrLeft"` 获得稳定对置。
- 既有文档与默认值无需迁移。
- 架构事实见 [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md)。
