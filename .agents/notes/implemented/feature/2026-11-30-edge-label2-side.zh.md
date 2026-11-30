# Agent Note: Independent GraphEdge label2 side / gap

Status: implemented

## Problem

`GraphEdge` 已有双路径标签（`label` / `label2`），但两个 attachment 共用一个 `style.labelSide` 与 `style.labelGap`。作者无法把主标签与副标签分到描边两侧（twaver.Link 的 `label.*` / `label2.*` 彼此独立，且默认分侧）。

## Decision

`GraphEdgeStyle` 增加 `label2Side` 与 `label2Gap`，各自独立于 `labelSide` / `labelGap`。默认：`labelSide` → `pathLeft`，`label2Side` → `pathRight`（左→右：下 / 上 —— 对应 twaver `label` bottom / `label2` top）。各 gap 省略 → `8`。`EdgeLabelAttachment` / `EdgeLabel2Attachment` 在路径定位后再应用 `style.label.offsetY` / `style.label2.offsetY`。

## Alternatives considered

- **继续共用 `labelSide`，只靠 `offsetY` 硬挪：** 否决 — 表达不了真正的对侧法向；此前 Edge 也不消费 `offsetY`。
- **省略时继承 `labelSide`（兼容优先）：** 否决 — 选用对齐 twaver 的对侧默认；同侧仍可通过显式同值获得。
- **改用 from/mid/to 离散锚点替代 side 枚举：** 否决 — 路径比例 + `EdgeLabelSide` 已落地；本变更只拆分归属。

## Consequences

- 只写了 `label2`、未写 side 的文档，会从「与 label 同侧」变为对侧法向。
- 需要同侧双标签的 skill / demo 把 `label2Side` 设成与 `labelSide` 相同。
- 架构事实见 [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md)；`offsetY` 宿主覆盖扩展见 [label-offset-y](./2026-11-26-label-offset-y.md)。
