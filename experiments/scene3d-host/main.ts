import {
  parseSceneDocument,
  SceneHost,
  ThreeRenderer,
  type SceneHostEvent,
} from '@neuravoxel/aitopo-scene3d'
import sceneJson from './scene.json'

const statusEl = document.querySelector('#status')
const perfEl = document.querySelector('#perf')
const viewEl = document.querySelector('#view')

function setStatus(text: string): void {
  if (statusEl) statusEl.textContent = text
}

if (!(viewEl instanceof HTMLElement)) {
  throw new Error('scene3d-host: missing #view element')
}

const renderer = new ThreeRenderer()
const host = new SceneHost({ renderer })

host.on((event: SceneHostEvent) => {
  if (event.type === 'error') {
    setStatus(`Error: ${event.message}`)
    console.error(event.cause ?? event.message)
  }
})

const doc = parseSceneDocument(sceneJson)
host.mount(viewEl)
host.load(doc)

setStatus(`${doc.meta?.title ?? 'Scene'} · drag to orbit · wheel to zoom`)

const resize = (): void => {
  const width = viewEl.clientWidth
  const height = viewEl.clientHeight
  if (width > 0 && height > 0) {
    renderer.resize(width, height)
  }
}

resize()
const observer = new ResizeObserver(resize)
observer.observe(viewEl)

let rafId = 0
let frames = 0
let fpsWindowStart = performance.now()
let displayFps = 0
let displayMs = 0

function paintPerfHud(): void {
  if (!(perfEl instanceof HTMLElement)) return
  const snap = renderer.getPerfSnapshot()
  if (!snap) {
    perfEl.textContent = 'fps —'
    return
  }
  perfEl.innerHTML =
    `<span class="fps">${displayFps} fps</span>  ${displayMs.toFixed(1)} ms\n` +
    `calls  ${snap.drawCalls}\n` +
    `tris   ${snap.triangles}\n` +
    `lines  ${snap.lines}\n` +
    `geom   ${snap.geometries}\n` +
    `tex    ${snap.textures}`
}

function tick(now: number): void {
  const frameStart = performance.now()
  renderer.beginFrame()
  renderer.endFrame()
  const frameMs = performance.now() - frameStart
  frames += 1
  const elapsed = now - fpsWindowStart
  if (elapsed >= 500) {
    displayFps = Math.round((frames * 1000) / elapsed)
    displayMs = frameMs
    frames = 0
    fpsWindowStart = now
    paintPerfHud()
  }
  rafId = requestAnimationFrame(tick)
}

rafId = requestAnimationFrame(tick)
paintPerfHud()

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(rafId)
  observer.disconnect()
  host.destroy()
})