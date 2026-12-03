# Agent Note: Node body diamond (decision)

Status: implemented

## Problem

Flowchart decision nodes (`type: "decision"`, e.g. 数据闭环「评估通过?」) stayed rectangular. Authors and readers expected a rhombus silhouette; the WorkFlow demo column had deferred true diamond / oval body paint and relied on type strings plus chrome. Circle already existed (`type: "tool"` / `data.shape: "circle"`); diamond had no engine path.

## Decision

- `NodeView` resolves body silhouette via `data.shape` first, then type defaults: `circle`/`tool` → circle; `diamond`/`decision` → diamond; else rectangle. Explicit `data.shape` overrides type (e.g. `decision` + `shape: "circle"` paints a circle).
- `NodePaintView` gains required `diamond` beside `circular` (mutually exclusive after resolve). `Canvas2DRenderer.drawNode` fills/strokes a four-vertex diamond inscribed in the body AABB (vertices at side midpoints — same points as side edge anchors).
- Selection / hover overlay rings stay AABB round-rects (same as circles today). No protocol schema change: `data.shape` remains the business bag string; `type: "decision"` alone is enough for flowchart authors.

## Alternatives considered

**ShapeNode polygon stand-in.** Rejected: loses ordinary GraphNode edge anchors / alarms / portal semantics and forces per-diagram point authoring.

**Opt-in only via `data.shape: "diamond"` without type default.** Rejected: every decision node would need a redundant field; mirroring the existing `tool` → circle default is the smaller authoring tax.

**Defer until oval/stadium also ship.** Rejected: product pages already need decision diamonds; oval remains a separate capability.

Fulfills the deferred “Engine shape primitives (true diamond / oval)” alternative recorded under [Demo flowchart group](./2026-11-23-demo-flows-group.md) for the diamond half only.

## Consequences

All existing `type: "decision"` nodes (skill goldens, 数据闭环 overview/detail, demo `flow-decision`) paint as diamonds after rebundle — no document migration. Elements **Node** demo shows rect / circle / diamond via type defaults and `data.shape` overrides. Oval / stadium body shapes stay unimplemented. Skill layout recipes document the diamond default.

## Testing

`tests/node-body-shape.spec.ts` pins type defaults and `data.shape` overrides. Rebundle: `pnpm run bundle:topo-diagram-skill`. Manual: open 自动驾驶全景-topo → 数据闭环 → confirm「评估通过?」is a rhombus.
