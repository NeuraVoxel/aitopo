# Agent Note: EdgeLabelSide `belowOrLeft`

Status: implemented

## Problem

`EdgeLabelSide` exposed `aboveOrRight` (screen-space H-above / V-right) but not its mirror. Dual labels on orthogonal feedback edges needed a stable screen-side pair; `pathLeft` / `pathRight` flip with travel direction across bends, so authors could not write `label2Side: "belowOrLeft"` without a GraphDocument parse failure.

## Decision

Extend `EdgeLabelSide` with `belowOrLeft`: horizontal → below stroke; vertical → left of stroke. Same enum on `labelSide` and `label2Side`. `placeAlongPath` / `offsetCenter` treat it as the exact mirror of `aboveOrRight`. Defaults unchanged (`pathLeft` / `pathRight`).

## Alternatives considered

- **Keep only `path*` + `offsetY`:** rejected — cannot keep a consistent screen side across orthogonal elbows.
- **Invent pixel offset axes:** rejected — side enum already ships; completing the screen-space pair is the smallest fix.

## Consequences

- Skill / feedback edges can set `labelSide: "aboveOrRight"` and `label2Side: "belowOrLeft"` for stable opposition.
- Existing documents and defaults need no migration.
- Architecture facts: [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md).
