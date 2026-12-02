# Agent Note: Complementary anchors honor corridor waypoints

Status: implemented

## Problem

`bottom→left` (and other complementary pairs) always took `complementaryElbow` (two segments) and discarded author `waypoints`. Closed-loop wraps such as OTA-bottom → left corridor → collect-left could not be expressed; the edge climbed the right column instead.

## Decision

In `edgeAnchorsFromRects`, when `waypoints` is non-empty, build `[from, ...waypoints, to]` (then orthogonalize). Complementary elbow is the fallback when waypoints are omitted. `EdgeView` clears absolute waypoints whenever an endpoint is remapped onto a collapsed group card, so collapse still rebuilds via relative elbow.

## Alternatives considered

- **Author-only hack (drop toAnchor):** rejected — lose left arrival pin; auto end side is unstable.
- **Always ignore waypoints on complementary:** rejected — blocks intentional multi-bend corridors.

## Consequences

- Diagram authors can set `fromAnchor`/`toAnchor` plus corridor `waypoints` for bottom/left wraps.
- Collapse remap must not rely on absolute waypoints (already cleared in `EdgeView`).
- Tests: `tests/edge-complementary-elbow.spec.ts`.
