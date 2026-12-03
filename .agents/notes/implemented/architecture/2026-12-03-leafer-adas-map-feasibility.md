# Agent Note: Leafer rendering ADAS Map — feasibility

Status: implemented

## Problem

ADAS Map ([`demo/samples/adas/map.ts`](../../../../demo/samples/adas/map.ts)) is drawn by aitopo `Network`. LeaferJS is vendored as a canvas-engine reference ([vendor LeaferUI](../process/2026-11-27-vendor-leafer-ui.md)), which raises whether Map could or should switch to Leafer for prettier pan/zoom or denser road chrome.

## Decision

**Visual Leafer Map is feasible; official Leafer Map hosting is not.**

- Leafer can draw Map’s Path / ShapeNode / Node geometry (S-curve ribbons, junction pads, stop lines, walkway / carpark / PUDO / roadblock, rotated ego) with Groups for layer order and built-in pan/zoom.
- Map stays on aitopo: same GraphDocument, layers, successor Edges, PropertyPanel, and `ADAS_*` themes as the rest of the ADAS catalog.
- `src/` and `demo/` still must not import Leafer or copy Leafer public API names ([vendor/README.md](../../../../vendor/README.md), [AGENTS.md](../../../../AGENTS.md)).
- Throwaway spike **authorized and present** at [`experiments/leafer-adas-map/`](../../../../experiments/leafer-adas-map/) (own `package.json` + `leafer-ui`; not on the demo registry). Delete the folder when the comparison is done.

Primitive map (spike-scale): GraphPath → Leafer Path; ShapeNode ribbon → closed Path; boxes → Box+Text; ego `angle` → Group `rotation` about rear axle (`around` = Map `angleAnchor`), plus axle-frame + heading Paths mirroring `DEMO_EGO_AXLE_FRAME_IMAGE`; panels → Group; successor Edges → straight Path + arrow (SD dashed links, HD cyan lane_successor + lane_end anchors).

## Alternatives considered

- **Throwaway Leafer spike:** accepted as a one-off under `experiments/leafer-adas-map/` — not a demo catalog row and not an `src/` dependency.
- **Policy-exempt parallel “Map (Leafer)” demo host:** rejected for now — dual selection/theme/layout glue for little ADAS-content gain; would require rewriting the Leafer vendor note first.
- **Replace aitopo with Leafer for Map:** rejected — conflicts with twaver clean-room authority; Map is not a performance hotspot; would orphan Map from the shared ADAS Network shell.

## Consequences

- Map visual polish continues inside aitopo geometry / chrome (parametric spine already in `map.ts`).
- Engine proposals may still cite Leafer for infinite-canvas *ideas*; they do not cite this Map sample as a Leafer adoption precedent.
- Spike stays out of `src/` and the demo registry until a policy note supersedes [vendor LeaferUI](../process/2026-11-27-vendor-leafer-ui.md).
- Run spike: `cd experiments/leafer-adas-map && pnpm install && pnpm dev`.

## Testing

- `pnpm run doc-sync` on this note pair.
- Manual: official ADAS Map still loads via aitopo; Leafer spike is a separate Vite app on port 5188.
