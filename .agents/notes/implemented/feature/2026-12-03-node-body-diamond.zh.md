# Agent Note: 节点体菱形（decision）

Status: implemented

## Problem

流程图决策节点（`type: "decision"`，例如数据闭环「评估通过?」）仍画成圆角矩形。作者与读者期望菱形轮廓；WorkFlow 演示列曾把真正的菱形/椭圆体绘制延后，只靠 type 字符串与配色表意。圆形已有（`type: "tool"` / `data.shape: "circle"`）；菱形没有引擎路径。

## Decision

- `NodeView` 先读 `data.shape`，再按 type 默认：`circle`/`tool` → 圆；`diamond`/`decision` → 菱形；否则矩形。显式 `data.shape` 覆盖 type（例如 `decision` + `shape: "circle"` 画圆）。
- `NodePaintView` 在 `circular` 旁增加必填 `diamond`（解析后互斥）。`Canvas2DRenderer.drawNode` 在 body AABB 内填充/描边四顶点菱形（顶点落在四边中点——与侧向边锚点一致）。
- 选中/悬停描边仍用 AABB 圆角矩形（与现有圆形节点相同）。协议 schema 不改：`data.shape` 仍是业务袋字符串；流程图作者只需 `type: "decision"`。

## Alternatives considered

**用 ShapeNode 多边形顶替。** 否决：丢掉普通 GraphNode 的边锚点 / alarm / portal 语义，且每个图都要手写顶点。

**仅 `data.shape: "diamond"` 可选、不绑 type。** 否决：每个决策节点都要多写字段；对齐已有的 `tool` → 圆默认，作者成本更小。

**等椭圆/胶囊体一起做。** 否决：产品页已需要决策菱形；椭圆仍是单独能力。

兑现 [Demo flowchart group](./2026-11-23-demo-flows-group.md) 中延后的「Engine shape primitives (true diamond / oval)」里菱形这一半。

## Consequences

现有全部 `type: "decision"` 节点（skill 金样、数据闭环总览/详流、demo `flow-decision`）在 rebundle 后即画成菱形——无需迁文档。Elements **Node** demo 展示矩形 / 圆形 / 菱形（type 默认与 `data.shape` 覆盖）。椭圆/胶囊体仍未实现。Skill layout recipes 写明菱形默认。

## Testing

`tests/node-body-shape.spec.ts` 钉死 type 默认与 `data.shape` 覆盖。Rebundle：`pnpm run bundle:topo-diagram-skill`。手工：打开自动驾驶全景-topo → 数据闭环 → 确认「评估通过?」为菱形。
