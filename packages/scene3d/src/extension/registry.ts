import { SceneState } from '../model/scene-state.ts'
import type { SceneDocument } from '../protocol/types.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export class ExtensionRegistry {
  private readonly kindToExtension: ReadonlyMap<string, SceneExtension>
  private readonly renderables = new Map<string, Renderable>()
  private readonly entityKinds = new Map<string, string>()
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
        this.dropRenderable(entityId, renderable)
      }
    }

    for (const entity of doc.entities) {
      const extension = this.kindToExtension.get(entity.kind)
      const existing = this.renderables.get(entity.id)

      if (!extension) {
        if (existing) {
          this.dropRenderable(entity.id, existing)
        }
        continue
      }

      const kindChanged = this.entityKinds.get(entity.id) !== entity.kind
      if (!existing || kindChanged) {
        if (existing) {
          this.dropRenderable(entity.id, existing)
        }
        const renderable = extension.create(entity, ctx)
        this.renderables.set(entity.id, renderable)
        this.entityKinds.set(entity.id, entity.kind)
        this.registerPick(renderable)
        renderable.sync(entity, ctx)
        continue
      }

      existing.sync(entity, ctx)
    }
  }

  disposeAll(): void {
    for (const renderable of this.renderables.values()) {
      this.unregisterPick(renderable)
      renderable.dispose()
    }
    this.renderables.clear()
    this.entityKinds.clear()
    this.pickIdToEntityId.clear()
  }

  entityIdForPickId(pickId: number): string | undefined {
    return this.pickIdToEntityId.get(pickId)
  }

  /** Test / internal introspection; not part of the public package export surface. */
  debugRenderableIds(): readonly string[] {
    return [...this.renderables.keys()].sort()
  }

  /** Test / internal introspection; not part of the public package export surface. */
  debugRenderable(entityId: string): Renderable | undefined {
    return this.renderables.get(entityId)
  }

  private dropRenderable(entityId: string, renderable: Renderable): void {
    this.unregisterPick(renderable)
    renderable.dispose()
    this.renderables.delete(entityId)
    this.entityKinds.delete(entityId)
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