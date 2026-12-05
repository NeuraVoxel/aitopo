import {
  parseSceneDocument,
  SceneHost,
  ThreeRenderer,
  type SceneHostEvent,
} from '@neuravoxel/aitopo-scene3d'
import sceneJson from './scene.json'

const statusEl = document.querySelector('#status')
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

window.addEventListener('beforeunload', () => {
  observer.disconnect()
  host.destroy()
})