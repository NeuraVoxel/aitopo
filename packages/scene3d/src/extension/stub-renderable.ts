import type { SceneEntity } from '../protocol/types.ts'
import type { ExtensionContext, Renderable } from './types.ts'

export interface StubRenderable extends Renderable {
  lastSynced: SceneEntity | undefined
  disposed: boolean
}

export function createStubRenderable(entityId: string, pickId?: number): StubRenderable {
  let lastSynced: SceneEntity | undefined
  let disposed = false

  const renderable: StubRenderable = {
    entityId,
    get lastSynced() {
      return lastSynced
    },
    get disposed() {
      return disposed
    },
    sync(entity: SceneEntity, _ctx: ExtensionContext) {
      lastSynced = entity
    },
    dispose() {
      disposed = true
      lastSynced = undefined
    },
  }

  if (pickId !== undefined) {
    renderable.pickId = pickId
  }

  return renderable
}