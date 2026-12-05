import type { Pose, SceneEntity } from '../protocol/types.ts'
import { createStubRenderable } from './stub-renderable.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export type InstancePrimitive = 'box' | 'sphere'

export interface InstancesParams {
  readonly primitive: InstancePrimitive
  readonly poses: readonly Pose[]
}

export class InstancesExtension implements SceneExtension {
  readonly claimedKinds = ['instances'] as const

  create(entity: SceneEntity, _ctx: ExtensionContext): Renderable {
    return createStubRenderable(entity.id)
  }
}