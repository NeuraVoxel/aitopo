# Agent Note: Independent GraphEdge label2 side / gap

Status: implemented

## Problem

`GraphEdge` already exposes dual path labels (`label` / `label2`), but both attachments read one shared `style.labelSide` and `style.labelGap`. Authors could not place the primary label on one side of the stroke and the secondary on the other (twaver.Link keeps `label.*` and `label2.*` independent, with opposite-side defaults).

## Decision

`GraphEdgeStyle` gains `label2Side` and `label2Gap`, each independent of `labelSide` / `labelGap`. Defaults: `labelSide` → `pathLeft`, `label2Side` → `pathRight` (left-to-right: below / above — twaver `label` bottom / `label2` top idea). Each gap omitted → `8`. `EdgeLabelAttachment` / `EdgeLabel2Attachment` also apply `style.label.offsetY` / `style.label2.offsetY` after path placement.

## Alternatives considered

- **Keep shared `labelSide` + hack with `offsetY` only:** rejected — cannot express true opposite normals; Edge also ignored `offsetY` before this change.
- **Omit → inherit `labelSide` (compat-first):** rejected — user chose twaver-aligned opposite defaults; same-side remains available by setting both sides explicitly.
- **Discrete from/mid/to anchors instead of side enums:** rejected — path ratios + `EdgeLabelSide` already ship; this change only splits ownership.

## Consequences

- Documents that set only `label2` (no side) move from same-side-as-label to the opposite normal.
- Skill / demo authors who need same-side dual labels set `label2Side` to match `labelSide`.
- Architecture facts live with [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md); `offsetY` host coverage expands in [label-offset-y](./2026-11-26-label-offset-y.md).
