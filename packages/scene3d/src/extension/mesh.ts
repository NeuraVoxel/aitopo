import type { SceneEntity } from '../protocol/types.ts'
import { createStubRenderable } from './stub-renderable.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export type MeshPrimitive = 'box' | 'sphere'

export interface MeshParams {
  readonly primitive: MeshPrimitive
  readonly size?: readonly [number, number, number]
  readonly radius?: number
  /** Loaded via AssetLoader on the Three path; no-op under NullRenderer when set. */
  readonly uri?: string
}

export class MeshExtension implements SceneExtension {
  readonly claimedKinds = ['mesh'] as const

  create(entity: SceneEntity, _ctx: ExtensionContext): Renderable {
    return createStubRenderable(entity.id)
  }
}