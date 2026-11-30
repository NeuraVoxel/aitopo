# Agent Note: Edge path-tangent / custom label rotation

Status: implemented

## Problem

`GraphEdge` 双标签（`label` / `label2`）经 `placeAlongPath` 后仍为轴对齐绘制。作者无法对齐 twaver.Link 的沿线文字（`link.label.rotatable`）或固定角度覆盖（`label.rotate.angle` / `label2.rotate.angle`）。该缺口已在 [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md) 列为 deferred。

## Decision

`GraphEdgeStyle` 增加独立旋转控制（对齐 twaver「跟随 link」与「固定角度」的拆分，但不使用 twaver 公开 API 名）。协议 `version` 仍为 `1`。

| Field | Meaning | 省略时默认 |
|---|---|---|
| `labelRotatable?: boolean` | 主标签跟随 `labelAt` 处路径切线 | `false` |
| `label2Rotatable?: boolean` | 副标签跟随 `label2At` 处路径切线 | `false` |
| `labelAngle?: number` | 主标签额外角度（世界坐标，顺时针为正，与 Canvas / Node `angle` 一致） | `0` |
| `label2Angle?: number` | 副标签额外角度 | `0` |
| `labelKeepUpright?: boolean` | 切线驱动时，若文字会倒置则再加 180° | `true` |
| `label2KeepUpright?: boolean` | 副标签同上 | `true` |

绘制角：未 rotatable 则基角 `0`，否则为标签采样点 `atan2(tangent.y, tangent.x)`；keep-upright 在基角 cos &lt; 0 时再加 180°；最后加上 `labelAngle` / `label2Angle`。rotatable 与 angle 可同时设置。省略字段保持轴对齐绘制。

`EdgeLabelAttachment` / `EdgeLabel2Attachment` 将度数写入 `AttachmentPaintOp.angle`（省略 ≡ `0`）。绘制绕内容框中心旋转。定位仍用未旋转内容框；union / dirty 用旋转后 AABB 扩展；附件命中用 OBB（逆旋转后再矩形命中）。

## Alternatives considered

- **仅路径切线（无自定义度数）：** 否决 — twaver 两者都有；正交走廊需要固定倾角。
- **仅自定义度数（无 rotatable）：** 否决 — 失去「沿线」且需手算每段角度。
- **双标签共用一个 `labelRotatable`：** 否决 — label/label2 保持独立管理（[edge label2 side](./2026-11-30-edge-label2-side.md)）。
- **默认 rotatable `true`：** 否决 — 会重排既有边标签；twaver 默认为 `false`。
- **在 GraphEdge 上复用 Node `angle`：** 否决 — Edge 无本体枢轴；标签旋转是路径采样点处的附件局部角。

## Consequences

- 省略新字段时既有图不变。
- 正交折角：锐角处切线是段局部的；`labelAt` 跨过顶点时标签可能跳变（路径采样语义，非平滑曲率）。
- Elements Edge demo 含双标签旋转行（`labelRotatable` + `label2Angle`）。
- Skill dialect 记录 opt-in；默认仍轴对齐。
- 架构事实见 [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md)。
