import type { SceneEntity } from '../protocol/types.ts'
import type { ExtensionContext, Renderable } from './types.ts'

export interface StubRenderable extends Renderable {
  lastSynced: SceneEntity | undefined
}

export function createStubRenderable(entityId: string, pickId?: number): StubRenderable {
  let lastSynced: SceneEntity | undefined

  const renderable: StubRenderable = {
    entityId,
    get lastSynced() {
      return lastSynced
    },
    sync(entity: SceneEntity, _ctx: ExtensionContext) {
      lastSynced = entity
    },
    dispose() {
      lastSynced = undefined
    },
  }

  if (pickId !== undefined) {
    renderable.pickId = pickId
  }

  return renderable
}