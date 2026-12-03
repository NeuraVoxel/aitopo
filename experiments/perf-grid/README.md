# THROWAWAY · Perf-grid engine compare

N×N Create/Clear stress page modeled on twaver `Performance.html`, comparing **aitopo**, **twaver**, and **LeaferUI**.

- Not the official demo host (`demo/` still owns catalog samples).
- Must **not** be imported from `src/` or `demo/`.
- Decision context: [Perf-grid engine compare](../../.agents/notes/implemented/architecture/2026-12-03-perf-grid-engine-compare.md).

## Run

```sh
cd experiments/perf-grid
pnpm install
pnpm dev
```

Opens on port **5189**. aitopo is resolved via Vite alias to repo `src/` (no `file:` dep / no postinstall).

Optional twaver path override:

```sh
TWAVER_JS=/path/to/twaver.js pnpm dev
```

Default: `/Users/macff/Documents/DT/twaver/SDK2D/release/lib/twaver.js` (served at `/vendor/twaver.js`). If missing, aitopo / Leafer tabs still work; twaver tab shows an error.

## Metrics

HUD reports:

- `createMs` — time inside `driver.create`
- `paintMs` — double `requestAnimationFrame` after create
- `nodes` / `links`

Top-right **FPS** badge: shared rAF sampler (~1 Hz), shown for aitopo / twaver / Leafer alike (display refresh cadence, not paint-only).

**Stage color:** shared white `#ffffff` (`theme.ts`) behind all engines; link stroke lightened to `#c5cad0` so zoom-out does not wash gray.

Console also logs `*:createData` / twaver `refresh` (validateStart/End), matching the reference habit.

## Fairness (read before comparing numbers)

| Engine | Nodes | Links |
|--------|-------|-------|
| aitopo | lean `GraphNode` (no shadow/glow/icon) | lean `GraphEdge` straight (no arrow/flow/bundle glow) |
| twaver | vector `rectangle` Node (white/gray, no label) | `twaver.Link` + `paintBottom` batch stroke (Performance.html) |
| LeaferUI | draggable `Box` (links rebuild on drag) | one batched `Path` of all segments |

Same topology and spacing (`70px`); different API costs by design.

## Controls

- Row / Column — same option list as Performance.html (`10`…`1000`)
- **Links** — checkbox (default off); when on, create neighbor edges/links
- Create / Clear
- Engine tabs — remounts a single `#view`

Skipped vs reference: ZoomType, Show Alarm, Check attachments.

## Delete when done

Remove this folder (and the Agent Note pair) once the comparison is finished.
