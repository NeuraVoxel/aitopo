import type { SceneEntity } from '../protocol/types.ts'
import { createStubRenderable } from './stub-renderable.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export class AxesExtension implements SceneExtension {
  readonly claimedKinds = ['axes'] as const

  create(entity: SceneEntity, _ctx: ExtensionContext): Renderable {
    return createStubRenderable(entity.id)
  }
}