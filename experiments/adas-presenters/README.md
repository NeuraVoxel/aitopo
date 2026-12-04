# THROWAWAY · ADAS Presenter + 2D/3D mode spike

Vite page that loads one `GraphDocument`, calls `installAdas(network)`, and toggles
`setRenderMode('2d' | '3d')` with the WebGL Cube backend.

- Not the official demo host (`demo/` still owns catalog samples).
- Must **not** be imported from `src/` or `demo/`.
- Spec: [Dual render mode Presenter stack](../../.agents/notes/implemented/architecture/2026-12-04-render-mode-presenter-stack.md).

## Run

```sh
cd experiments/adas-presenters
pnpm install
pnpm dev
```

Opens on port **5190**. Engine resolves via Vite alias to repo `src/`. `three` is a dependency of this experiment package.

## Controls

- **2D / 3D** — top-right mode toggle (same document; no reload)
- 2D: default pan/zoom/select/move
- 3D: WebGL cubes + lines; drag to orbit, wheel to dolly (`OrbitCameraInteraction`)

## WebGL requirements

3D needs a browser with **WebGL enabled** (not sandboxed / `--disable-gpu`).
If the HUD says `GL_VENDOR = Disabled` or `3D blocked`, open the URL in a normal
Chrome/Firefox window (not an embedded/simple browser), enable hardware
acceleration, and check `chrome://gpu`. The Immersive Translate extension error
in the console is unrelated.

## API surface

```ts
import { installAdas, createAdasVehicle } from './src/install-adas.ts'

const uninstall = installAdas(network)
network.setRenderMode('3d') // requires NetworkOptions.createWebGLRenderer
uninstall()
```

## Delete when done

Remove this folder once the comparison / Presenter demo is finished (keep the engine note).
