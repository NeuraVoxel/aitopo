# Agent Note: Perf-grid engine compare (aitopo / twaver / Leafer)

Status: implemented

## Problem

Engine throughput talk (aitopo vs twaver vs LeaferUI) had no checked-in, same-topology Create/Clear harness. Agents and humans re-opened the local twaver `Performance.html` ad hoc and could not line up metrics with aitopo or Leafer.

## Decision

Add a throwaway Vite app at [`experiments/perf-grid/`](../../../../experiments/perf-grid/) (port **5189**) that rebuilds the Performance.html N×N grid scenario and mounts one engine at a time (aitopo `Network`, twaver `vector.Network`, Leafer viewport).

- Shared topology: Row×Column nodes at `70px` pitch, horizontal + vertical neighbor links; HUD `createMs` / double-rAF `paintMs` / counts.
- Natural APIs per engine (documented asymmetry): aitopo uses real `GraphEdge`; twaver keeps Performance.html `paintBottom` batch link stroke; Leafer batches links into one `Path`.
- twaver UMD is served from the local SDK via Vite middleware (`/vendor/twaver.js`, override with `TWAVER_JS`); missing file disables only the twaver tab.
- `src/` and `demo/` must not import this experiment or copy Leafer / twaver public API names into the engine. Complements [vendor LeaferUI](../process/2026-11-27-vendor-leafer-ui.md) and [Leafer ADAS Map feasibility](2026-12-03-leafer-adas-map-feasibility.md).

## Alternatives considered

- **Extend demo Perf sample only:** rejected — that grid is nodes-only and cannot host twaver / Leafer without breaking the clean-room demo shell.
- **Side-by-side three canvases:** rejected — shared interaction and timing noise; tabbed remount keeps one paint path per Create.
- **Force all three to batch-link paint:** rejected — would understate aitopo EdgeView cost and invent a Leafer-only “fake Edge”; fairness note + natural APIs is clearer.

## Consequences

- Run: `cd experiments/perf-grid && pnpm install && pnpm dev`.
- Delete the folder and this note pair when the comparison is finished.
- Numbers are methodology-aligned, not absolute rankings; interpret with the API asymmetry table in the experiment README.
- Lean chrome is document/`NetworkOptions` only (no ad-hoc `src/` forks in the harness).
- Zoom defaults are unrestricted ([viewport zoom range](2026-12-03-viewport-zoom-range.md)); harness need not pass min/max.
- aitopo harness is lean: `shadow: null`, select/hover `glow: false`, no icons, edges `flow/bundle/arrow` off, `expandPartialDirty: false`.

## Testing

- `pnpm run doc-sync` on this note pair.
- Manual: Create 50×50 on each tab; Clear empties; with `TWAVER_JS` unset and file missing, aitopo/Leafer still run.
