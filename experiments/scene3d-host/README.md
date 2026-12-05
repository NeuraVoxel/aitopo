# scene3d-host

Throwaway-or-long-lived **experiment** that mounts a static [`scene.json`](./scene.json) with `SceneHost` and `ThreeRenderer` from `@neuravoxel/aitopo-scene3d`.

This is **not** the official demo host and **not** Studio. It exists to manually exercise the phase-1 3D engine API against a checked-in `SceneDocument`.

## Run

From this directory:

```bash
pnpm install
pnpm dev
```

Vite serves on port **5190** (see [`vite.config.ts`](./vite.config.ts)).

## Scene

`scene.json` includes:

- `world` frame
- `axes` at the origin
- one `mesh` box
- one `instances` row of three boxes
- orbit `camera`

Drag to orbit; scroll to zoom when WebGL is available.

## Wiring

`experiments/` is outside the root pnpm workspace, so the app resolves the library through a Vite alias to `../../packages/scene3d/src/index.ts` instead of `workspace:*`.