# THROWAWAY · Leafer ADAS Map spike

Isolated Leafer render of the ADAS Map SD|HD corridor geometry.

- **Not** the official demo host (`demo/` still uses aitopo `Network`).
- Must **not** be imported from `src/` or `demo/`.
- Decision context: [Leafer ADAS Map feasibility](../../.agents/notes/implemented/architecture/2026-12-03-leafer-adas-map-feasibility.md).

## Run

```sh
cd experiments/leafer-adas-map
pnpm install
pnpm dev
```

Opens on port **5188**.

**Interaction**
- Hover: cyan highlight
- Click: purple selection + HUD details
- Drag **Ego**: move (whole axle-frame group)
- Empty drag: pan
- Wheel / trackpad: zoom (needs `@leafer-in/viewport`; Ctrl/⌘+wheel also zooms)

**Ego chrome** (aligned with aitopo Map `egoAxleFrameNode`): Pacifica box, rear-axle pivot `{u:0.5,v:0.82}`, red/green TF axes, cyan heading arrow (`speedMs→length`), 0° = −Y.

**Edges** (Map `kind: 'successor'`):
- SD: `sd-link-j1-j2` / `sd-link-j2-j3` — dashed medium asphalt + arrow
- HD: `hd-end-j*` lane_end boxes + `hd-succ-j1-j2` / `hd-succ-j2-j3` cyan successors + arrow

## Delete when done

Remove this entire folder (and drop the spike paragraph from the feasibility Agent Note) once the comparison is finished.
