import {
  Network,
  OrbitCameraInteraction,
  type GraphDocument,
  type GraphNode,
} from '@neuravoxel/aitopo'
// Direct engine path — Vite alias `@neuravoxel/aitopo` would swallow `/webgl`.
import { createWebGLRenderer } from '../../../src/render/webgl/index.ts'
import { createAdasVehicle, installAdas } from './install-adas.ts'

const view = mustEl('#view')
const hud = mustEl('#hud')
const btn2d = mustEl('#mode-2d') as HTMLButtonElement
const btn3d = mustEl('#mode-3d') as HTMLButtonElement

const network = new Network({
  defaultInteractions: true,
  viewStatsVisible: false,
  createWebGLRenderer,
})

const uninstallAdas = installAdas(network)
network.mount(view)
network.load(sampleDoc())
network.fitContent(48)

let orbitDisposer: (() => void) | null = null

function mustEl(sel: string): HTMLElement {
  const el = document.querySelector(sel)
  if (!(el instanceof HTMLElement)) throw new Error(`${sel} missing`)
  return el
}

function sampleDoc(): GraphDocument {
  const vehicles: GraphNode[] = [
    createAdasVehicle({ id: 'ego', x: 120, y: 160, pose: { x: 120, y: 160, z: 0, yaw: 0 } }),
    createAdasVehicle({ id: 'v1', x: 220, y: 120, pose: { x: 220, y: 120, z: 0, yaw: 25 } }),
    createAdasVehicle({ id: 'v2', x: 320, y: 200, pose: { x: 320, y: 200, z: 0, yaw: -15 } }),
    createAdasVehicle({ id: 'v3', x: 420, y: 140, pose: { x: 420, y: 140, z: 0, yaw: 40 } }),
  ].map(v => ({
    ...v,
    w: 48,
    h: 28,
    size3: { w: 48, h: 28, d: 18 },
    label: v.id,
    data: { fill: '#38bdf8', stroke: '#0ea5e9' },
  }))

  const pads: GraphNode[] = [
    { id: 'pad-a', type: 'node', label: 'pad', x: 80, y: 280, w: 64, h: 40 },
    { id: 'pad-b', type: 'node', label: 'pad', x: 280, y: 300, w: 64, h: 40 },
    { id: 'pad-c', type: 'node', label: 'pad', x: 480, y: 260, w: 64, h: 40 },
  ]

  return {
    version: 1,
    meta: { title: 'ADAS presenters spike', kind: 'custom' },
    nodes: [...vehicles, ...pads],
    edges: [
      { id: 'e1', from: 'ego', to: 'v1', kind: 'lane' },
      { id: 'e2', from: 'v1', to: 'v2', kind: 'lane' },
      { id: 'e3', from: 'v2', to: 'v3', kind: 'lane' },
      { id: 'e4', from: 'pad-a', to: 'pad-b' },
      { id: 'e5', from: 'pad-b', to: 'pad-c' },
    ],
    camera3: {
      position: { x: 280, y: -420, z: 380 },
      target: { x: 280, y: 180, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }
}

function setMode(mode: '2d' | '3d'): void {
  network.setRenderMode(mode)
  btn2d.classList.toggle('active', mode === '2d')
  btn3d.classList.toggle('active', mode === '3d')
  hud.textContent = `mode · ${mode} · nodes ${network.toJSON().nodes.length} · installAdas on`

  orbitDisposer?.()
  orbitDisposer = null
  if (mode === '3d') {
    // Extra to defaults: orbit uses session camera3 (PanZoom still present for 2d habits).
    orbitDisposer = new OrbitCameraInteraction().attach(network)
  }
}

/** Probe before mode switch — sandboxed / --disable-gpu browsers report Disabled vendor. */
function probeWebGL(): string | null {
  const canvas = document.createElement('canvas')
  const gl =
    canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false })
    ?? canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false })
    ?? canvas.getContext('experimental-webgl', { failIfMajorPerformanceCaveat: false })
  if (gl === null) {
    return 'WebGL unavailable in this browser process (GPU/WebGL disabled or sandboxed). Open http://127.0.0.1:5190/ in a normal Chrome/Firefox window with hardware acceleration on; check chrome://gpu.'
  }
  return null
}

btn2d.addEventListener('click', () => {
  setMode('2d')
})
btn3d.addEventListener('click', () => {
  const probe = probeWebGL()
  if (probe !== null) {
    hud.textContent = `3D blocked · ${probe}`
    btn3d.disabled = true
    btn3d.title = probe
    return
  }
  try {
    setMode('3d')
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    hud.textContent = `3D failed · ${message}`
    btn3d.disabled = true
  }
})

const startupProbe = probeWebGL()
if (startupProbe !== null) {
  btn3d.disabled = true
  btn3d.title = startupProbe
  hud.textContent = '2D ok · 3D blocked (WebGL disabled in this browser — see button tooltip)'
} else {
  setMode('2d')
}

window.addEventListener('beforeunload', () => {
  orbitDisposer?.()
  uninstallAdas()
  network.destroy()
})
