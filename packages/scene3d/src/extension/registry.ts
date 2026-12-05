import { SceneState } from '../model/scene-state.ts'
import type { SceneDocument } from '../protocol/types.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export class ExtensionRegistry {
  private readonly kindToExtension: ReadonlyMap<string, SceneExtension>
  private readonly renderables = new Map<string, Renderable>()
  private readonly pickIdToEntityId = new Map<number, string>()

  constructor(extensions: readonly SceneExtension[]) {
    const kindToExtension = new Map<string, SceneExtension>()
    for (const extension of extensions) {
      for (const kind of extension.claimedKinds) {
        kindToExtension.set(kind, extension)
      }
    }
    this.kindToExtension = kindToExtension
  }

  syncDocument(doc: SceneDocument, ctx: ExtensionContext): void {
    const state = SceneState.fromDocument(doc)
    const docIds = new Set(state.entityIds())

    for (const [entityId, renderable] of this.renderables) {
      if (!docIds.has(entityId)) {
        this.unregisterPick(renderable)
        renderable.dispose()
        this.renderables.delete(entityId)
      }
    }

    for (const entity of doc.entities) {
      const extension = this.kindToExtension.get(entity.kind)
      if (!extension) {
        continue
      }

      let renderable = this.renderables.get(entity.id)
      if (!renderable) {
        renderable = extension.create(entity, ctx)
        this.renderables.set(entity.id, renderable)
        this.registerPick(renderable)
      }

      renderable.sync(entity, ctx)
    }
  }

  disposeAll(): void {
    for (const renderable of this.renderables.values()) {
      this.unregisterPick(renderable)
      renderable.dispose()
    }
    this.renderables.clear()
    this.pickIdToEntityId.clear()
  }

  entityIdForPickId(pickId: number): string | undefined {
    return this.pickIdToEntityId.get(pickId)
  }

  /** Test / internal introspection; not part of the public package export surface. */
  debugRenderableIds(): readonly string[] {
    return [...this.renderables.keys()].sort()
  }

  private registerPick(renderable: Renderable): void {
    if (renderable.pickId === undefined) {
      return
    }
    this.pickIdToEntityId.set(renderable.pickId, renderable.entityId)
  }

  private unregisterPick(renderable: Renderable): void {
    if (renderable.pickId === undefined) {
      return
    }
    this.pickIdToEntityId.delete(renderable.pickId)
  }
}