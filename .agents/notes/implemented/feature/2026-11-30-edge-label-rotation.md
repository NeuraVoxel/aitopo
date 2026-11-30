# Agent Note: Edge path-tangent / custom label rotation

Status: implemented

## Problem

`GraphEdge` dual labels (`label` / `label2`) were painted axis-aligned after `placeAlongPath`. Authors could not match twaver.Link’s along-link text (`link.label.rotatable`) or a fixed degrees override (`label.rotate.angle` / `label2.rotate.angle`). The gap was listed as deferred under [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md).

## Decision

`GraphEdgeStyle` gains independent rotation controls (twaver “follow link” vs “fixed angle” split, without twaver public API names). Protocol `version` stays `1`.

| Field | Meaning | Default when omitted |
|---|---|---|
| `labelRotatable?: boolean` | Primary follows path tangent at `labelAt` | `false` |
| `label2Rotatable?: boolean` | Secondary follows path tangent at `label2At` | `false` |
| `labelAngle?: number` | Extra primary degrees (world, clockwise-positive like Canvas / Node `angle`) | `0` |
| `label2Angle?: number` | Extra secondary degrees | `0` |
| `labelKeepUpright?: boolean` | When tangent-driven, add 180° if text would read upside-down | `true` |
| `label2KeepUpright?: boolean` | Same for label2 | `true` |

Paint angle: base = `0` if not rotatable, else `atan2(tangent.y, tangent.x)` at the label sample; keep-upright flip when cosine of base &lt; 0; then add `labelAngle` / `label2Angle`. Both rotatable and angle may be set. Omitted fields keep axis-aligned paint.

`EdgeLabelAttachment` / `EdgeLabel2Attachment` stash degrees on `AttachmentPaintOp.angle` (omit ≡ `0`). Paint rotates about the content-box center. Content bounds stay unrotated for placement; union / dirty expand with the rotated AABB; attachment hit uses the OBB (inverse-rotate then rect hit).

## Alternatives considered

- **Path-tangent only (no custom degrees):** rejected — twaver exposes both; authors need fixed tilt on orthogonal corridors.
- **Custom degrees only (no rotatable):** rejected — loses “along link” without hand-computing angles per bend.
- **Single shared `labelRotatable` for both labels:** rejected — label/label2 stay independently managed ([edge label2 side](./2026-11-30-edge-label2-side.md)).
- **Default rotatable `true`:** rejected — would reflow every existing edge label; twaver default is `false`.
- **Reuse Node `angle` on GraphEdge:** rejected — Edge has no body pivot; label rotation is attachment-local at the path sample.

## Consequences

- Existing diagrams unchanged when the new fields are omitted.
- Orthogonal elbows: tangent at a sharp corner is segment-local; labels near bends may jump when `labelAt` crosses a vertex (path-sample semantics, not smoothed curvature).
- Elements Edge demo includes a dual-label rotation row (`labelRotatable` + `label2Angle`).
- Skill dialect documents the opt-in; default remains axis-aligned.
- Architecture facts live with [graph-edge-attachments](../architecture/2026-09-12-graph-edge-attachments.md).
