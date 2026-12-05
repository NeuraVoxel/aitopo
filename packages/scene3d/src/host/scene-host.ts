import { AxesExtension } from '../extension/axes.ts'
import { GroupExtension } from '../extension/group.ts'
import { InstancesExtension } from '../extension/instances.ts'
import { MeshExtension } from '../extension/mesh.ts'
import { ExtensionRegistry } from '../extension/registry.ts'
import type { ExtensionContext, SceneExtension } from '../extension/types.ts'
import { TransformTree } from '../model/transform-tree.ts'
import { NoopMessageProjection } from '../projection/noop.ts'
import type { MessageEvent, MessageProjection } from '../projection/types.ts'
import { applyScenePatch, parseSceneDocument } from '../protocol/index.ts'
import type { SceneCamera, SceneDocument } from '../protocol/types.ts'
import { NullRenderer } from '../render/null-renderer.ts'
import type { Renderer } from '../render/types.ts'

export type SceneHostEvent =
  | { type: 'selectionChanged'; ids: readonly string[] }
  | { type: 'hoverChanged'; id: string | null }
  | { type: 'cameraChanged'; camera: SceneCamera }
  | { type: 'error'; message: string; cause?: unknown }

export interface SceneHostOptions {
  extensions?: readonly SceneExtension[]
  renderer?: Renderer
  projection?: MessageProjection
}

const EMPTY_DOCUMENT = parseSceneDocument({ version: 1, entities: [] })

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
  private doc: SceneDocument = EMPTY_DOCUMENT
  private selection: string[] = []
  private readonly listeners = new Set<(e: SceneHostEvent) => void>()
  private mounted = false

  constructor(options?: SceneHostOptions) {
    this.renderer = options?.renderer ?? new NullRenderer()
    this.registry = new ExtensionRegistry(options?.extensions ?? defaultExtensions())
    this.projection = options?.projection ?? new NoopMessageProjection()
  }

  mount(el: HTMLElement): void {
    this.renderer.mount(el)
    this.mounted = true
    if (typeof el.clientWidth === 'number' && typeof el.clientHeight === 'number') {
      this.renderer.resize(el.clientWidth, el.clientHeight)
    }
  }

  load(doc: SceneDocument): void {
    this.doc = doc
    this.syncScene()
  }

  apply(patch: unknown): void {
    this.doc = applyScenePatch(this.doc, patch)
    this.syncScene()
  }

  setCamera(camera: SceneCamera): void {
    this.doc = { ...this.doc, camera }
    this.emit({ type: 'cameraChanged', camera })
  }

  getDocument(): SceneDocument {
    return this.doc
  }

  getSelection(): readonly string[] {
    return this.selection
  }

  setSelection(ids: readonly string[]): void {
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
    this.registry.disposeAll()
    this.renderer.dispose()
    this.listeners.clear()
    this.mounted = false
  }

  private syncScene(): void {
    const tree = TransformTree.fromFrames(this.doc.frames ?? [])
    const ctx: ExtensionContext = {
      renderer: this.renderer,
      tree,
      gpu: null,
    }
    this.registry.syncDocument(this.doc, ctx)
    if (this.mounted) {
      this.renderer.beginFrame()
      this.renderer.endFrame()
    }
  }

  private emit(event: SceneHostEvent): void {
    for (const listener of this.listeners) {
      listener(event)
    }
  }
}