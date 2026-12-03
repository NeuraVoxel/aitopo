# Agent Note: Configurable viewport zoom range (default unrestricted)

Status: implemented

## Problem

Wheel / `setZoom` / `fitBounds` clamped to a fixed `0.25`…`4` band. Dense grids and large maps could not zoom out far enough; hosts had no supported way to open or tighten the clamp without forking Viewport.

## Decision

- `Viewport` keeps an internal min/max applied by `setZoom` / `zoomAt` / `fitBounds` / `setCamera`, with `setZoomRange(min, max)` to replace it.
- Defaults are effectively unrestricted: exported `MIN_ZOOM = 1e-6` (invertibility floor) and `MAX_ZOOM = 1e6`.
- `NetworkOptions.minZoom` / `maxZoom` forward into `setZoomRange` at construct time (omit ≡ defaults).

## Alternatives considered

- **Keep 0.25…4 defaults, opt-in wider range only:** rejected — callers already hit the floor on large content; “default unrestricted + optional tighter host clamp” matches the ask.
- **No clamp at all (allow zoom ≤ 0):** rejected — breaks screen↔world math; keep a tiny positive floor.

## Consequences

- Fit of very large scenes can zoom below the old 0.25 floor (overflow-at-min-zoom cases shrink).
- Hosts that want the previous band pass `minZoom: 0.25, maxZoom: 4`.
- Exported `MIN_ZOOM` / `MAX_ZOOM` now mean the default unrestricted band, not the old product clamp.

## Testing

- `tests/geom-layout.spec.ts` — `fitBounds` zoom `2` unchanged for a small scene.
- Manual: demo Network wheel past former 0.25 floor; `new Network({ minZoom: 0.25, maxZoom: 4 })` restores the old band.
