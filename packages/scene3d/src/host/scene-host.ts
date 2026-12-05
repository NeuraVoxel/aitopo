import { AxesExtension } from '../extension/axes.ts'
import { GroupExtension } from '../extension/group.ts'
import { InstancesExtension } from '../extension/instances.ts'
import { MeshExtension } from '../extension/mesh.ts'
import { ExtensionRegistry } from '../extension/registry.ts'
import type { ExtensionContext, SceneExtension } from '../extension/types.ts'
import { TransformTree } from '../model/transform-tree.ts'
import { isEntityPickable } from '../model/visibility.ts'
import { NoopMessageProjection } from '../projection/noop.ts'
import type { MessageEvent, MessageProjection } from '../projection/types.ts'
import { assertEntityFrameIds } from '../protocol/frame-graph.ts'
import { applyScenePatch, parseSceneDocument } from '../protocol/index.ts'
import type { SceneCamera, SceneDocument } from '../protocol/types.ts'
import { NullRenderer } from '../render/null-renderer.ts'
import { createDefaultAssetLoader, type AssetLoader } from '../render/three/asset-loader.ts'
import type { Renderer } from '../render/types.ts'
import { createOrbitState, DEFAULT_ORBIT_CAMERA, orbitDrag, orbitZoom } from './camera-orbit.ts'
import { firstPickableHit } from './picker.ts'

export type SceneHostEvent =
  | { type: 'selectionChanged'; ids: readonly string[] }
  | { type: 'hoverChanged'; id: string | null }
  | { type: 'cameraChanged'; camera: SceneCamera }
  | { type: 'error'; message: string; cause?: unknown }

export interface SceneHostOptions {
  extensions?: readonly SceneExtension[]
  renderer?: Renderer
  projection?: MessageProjection
  /** Used when a mesh `params.uri` loads. Defaults to the glTF loader. */
  assetLoader?: AssetLoader
}

const EMPTY_DOCUMENT = parseSceneDocument({ version: 1, entities: [] })
const CLICK_SLOP_PX = 3

interface PointerDrag {
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastY: number
  moved: boolean
}

function defaultExtensions(): readonly SceneExtension[] {
  return [
    new GroupExtension(),
    new AxesExtension(),
    new MeshExtension(),
    new InstancesExtension(),
  ]
}

export class SceneHost {
  private readonly renderer: Renderer
  private readonly registry: ExtensionRegistry
  private readonly projection: MessageProjection
  private readonly assetLoader: AssetLoader
  private doc: SceneDocument = EMPTY_DOCUMENT
  private selection: string[] = []
  private hoverId: string | null = null
  private readonly listeners = new Set<(e: SceneHostEvent) => void>()
  private mounted = false
  private destroyed = false
  private pointerTarget: HTMLElement | null = null
  private drag: PointerDrag | null = null

  constructor(options?: SceneHostOptions) {
    this.renderer = options?.renderer ?? new NullRenderer()
    this.registry = new ExtensionRegistry(options?.extensions ?? defaultExtensions())
    this.projection = options?.projection ?? new NoopMessageProjection()
    this.assetLoader = options?.assetLoader ?? createDefaultAssetLoader()
  }

  mount(el: HTMLElement): void {
    if (this.destroyed) return
    this.renderer.mount(el)
    this.mounted = true
    if (typeof el.clientWidth === 'number' && typeof el.clientHeight === 'number') {
      this.renderer.resize(el.clientWidth, el.clientHeight)
    }
    if (this.renderer.capabilities?.picking === true) {
      this.attachPointers(this.renderer.eventTarget?.() ?? el)
    }
    this.requestFrame()
  }

  /**
   * Replace the scene.
   * Assigns the document only after the frame graph and registry sync succeed.
   * A throw leaves the previous document and a registry synced to that document.
   */
  load(doc: SceneDocument): void {
    if (this.destroyed) return
    this.replaceDocument(doc)
  }

  /**
   * Apply a patch, then publish the result only after sync succeeds.
   * @throws when the patch is invalid or sync fails. The previous document stays published.
   */
  apply(patch: unknown): void {
    if (this.destroyed) return
    this.replaceDocument(applyScenePatch(this.doc, patch))
  }

  setCamera(camera: SceneCamera): void {
    if (this.destroyed) return
    this.doc = { ...this.doc, camera }
    this.renderer.syncCamera?.(camera)
    this.emit({ type: 'cameraChanged', camera })
    this.requestFrame()
  }

  getDocument(): SceneDocument {
    return this.doc
  }

  getSelection(): readonly string[] {
    return this.selection
  }

  setSelection(ids: readonly string[]): void {
    if (this.destroyed) return
    if (sameIds(this.selection, ids)) return
    this.selection = [...ids]
    this.emit({ type: 'selectionChanged', ids: this.selection })
  }

  on(handler: (e: SceneHostEvent) => void): () => void {
    this.listeners.add(handler)
    return () => {
      this.listeners.delete(handler)
    }
  }

  /** Reserved Studio seam */
  projectMessage(msg: MessageEvent): void {
    const ops = this.projection.project(msg)
    if (ops.length > 0) {
      this.apply({ ops })
    }
  }

  destroy(): void {
    this.destroyed = true
    this.mounted = false
    this.detachPointers()
    this.registry.disposeAll()
    this.renderer.dispose()
    this.listeners.clear()
  }

  private replaceDocument(next: SceneDocument): void {
    const tree = TransformTree.fromFrames(next.frames ?? [])
    assertEntityFrameIds(next)
    const previous = this.doc
    try {
      this.projectDocument(next, tree)
    } catch (error) {
      this.projectDocument(previous, TransformTree.fromFrames(previous.frames ?? []))
      this.requestFrame()
      throw error
    }
    this.doc = next
    this.refreshHover()
    this.requestFrame()
  }

  private projectDocument(doc: SceneDocument, tree: TransformTree): void {
    this.renderer.syncCamera?.(doc.camera ?? DEFAULT_ORBIT_CAMERA)
    const ctx: ExtensionContext = {
      renderer: this.renderer,
      tree,
      gpu: this.renderer.gpu ?? null,
      loadGltf: this.loadGltf,
      reportError: this.reportError,
      requestFrame: this.requestFrame,
      ...(doc.layers !== undefined ? { layers: doc.layers } : {}),
    }
    this.registry.syncDocument(doc, ctx)
  }

  private readonly loadGltf = (uri: string): Promise<unknown> => this.assetLoader.loadGltf(uri)

  private readonly reportError = (message: string, cause?: unknown): void => {
    if (this.destroyed) return
    if (cause !== undefined) {
      this.emit({ type: 'error', message, cause })
      return
    }
    this.emit({ type: 'error', message })
  }

  private readonly requestFrame = (): void => {
    if (!this.mounted || this.destroyed) return
    this.renderer.beginFrame()
    this.renderer.endFrame()
  }

  private refreshHover(): void {
    if (this.hoverId === null) return
    const entity = this.doc.entities.find((item) => item.id === this.hoverId)
    if (entity && isEntityPickable(entity, this.doc.layers)) return
    this.hoverId = null
    this.emit({ type: 'hoverChanged', id: null })
  }

  private currentCamera(): SceneCamera {
    return this.doc.camera ?? DEFAULT_ORBIT_CAMERA
  }

  private attachPointers(target: HTMLElement): void {
    this.detachPointers()
    this.pointerTarget = target
    target.addEventListener('pointerdown', this.onPointerDown)
    target.addEventListener('pointermove', this.onPointerMove)
    target.addEventListener('pointerup', this.onPointerUp)
    target.addEventListener('pointercancel', this.onPointerCancel)
    target.addEventListener('wheel', this.onWheel, { passive: false })
  }

  private detachPointers(): void {
    const target = this.pointerTarget
    if (!target) return
    target.removeEventListener('pointerdown', this.onPointerDown)
    target.removeEventListener('pointermove', this.onPointerMove)
    target.removeEventListener('pointerup', this.onPointerUp)
    target.removeEventListener('pointercancel', this.onPointerCancel)
    target.removeEventListener('wheel', this.onWheel)
    this.pointerTarget = null
    this.drag = null
  }

  private readonly onPointerDown = (event: Event): void => {
    if (this.destroyed) return
    const ev = event as PointerEvent
    if (ev.button !== 0) return
    this.drag = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      lastX: ev.clientX,
      lastY: ev.clientY,
      moved: false,
    }
    const target = this.pointerTarget
    if (target && typeof target.setPointerCapture === 'function') {
      target.setPointerCapture(ev.pointerId)
    }
  }

  private readonly onPointerMove = (event: Event): void => {
    if (this.destroyed) return
    const ev = event as PointerEvent
    if (this.drag) {
      if (ev.pointerId !== this.drag.pointerId) return
      const dx = ev.clientX - this.drag.lastX
      const dy = ev.clientY - this.drag.lastY
      this.drag.lastX = ev.clientX
      this.drag.lastY = ev.clientY
      if (Math.hypot(ev.clientX - this.drag.startX, ev.clientY - this.drag.startY) > CLICK_SLOP_PX) {
        this.drag.moved = true
      }
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return
      this.setCamera(orbitDrag(createOrbitState(this.currentCamera()), { dx, dy }))
      return
    }
    this.updateHover(ev)
  }

  private readonly onPointerUp = (event: Event): void => {
    if (this.destroyed) return
    const ev = event as PointerEvent
    const drag = this.drag
    if (!drag || ev.pointerId !== drag.pointerId) return
    this.drag = null
    this.releaseCapture(ev.pointerId)
    if (!drag.moved) this.commitPick(ev)
  }

  private readonly onPointerCancel = (event: Event): void => {
    if (this.destroyed) return
    const ev = event as PointerEvent
    if (!this.drag || ev.pointerId !== this.drag.pointerId) return
    this.drag = null
    this.releaseCapture(ev.pointerId)
  }

  private readonly onWheel = (event: Event): void => {
    if (this.destroyed) return
    const ev = event as WheelEvent
    if (typeof ev.preventDefault === 'function') ev.preventDefault()
    this.setCamera(orbitZoom(createOrbitState(this.currentCamera()), ev.deltaY))
  }

  private releaseCapture(pointerId: number): void {
    const target = this.pointerTarget
    if (target?.hasPointerCapture?.(pointerId)) {
      target.releasePointerCapture(pointerId)
    }
  }

  private updateHover(ev: PointerEvent): void {
    const id = this.pickFromEvent(ev)
    if (id === this.hoverId) return
    this.hoverId = id
    this.emit({ type: 'hoverChanged', id })
  }

  private commitPick(ev: PointerEvent): void {
    const id = this.pickFromEvent(ev)
    this.setSelection(id === null ? [] : [id])
  }

  private pickFromEvent(ev: PointerEvent): string | null {
    if (typeof ev.offsetX !== 'number' || typeof ev.offsetY !== 'number') return null
    const hits = this.renderer.pickAt?.(ev.offsetX, ev.offsetY) ?? []
    return firstPickableHit(hits, this.doc)
  }

  private emit(event: SceneHostEvent): void {
    if (this.destroyed) return
    for (const listener of this.listeners) {
      listener(event)
    }
  }
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}
