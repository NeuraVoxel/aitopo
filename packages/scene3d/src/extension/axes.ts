import { entityWorldPose } from '../model/entity-pose.ts'
import { isEntityVisible } from '../model/visibility.ts'
import type { SceneEntity } from '../protocol/types.ts'
import { isThreeGpu } from '../render/three/gpu.ts'
import { MountedObject } from '../render/three/mounted-object.ts'
import { createAxesObject } from '../render/three/objects.ts'
import { createStubRenderable } from './stub-renderable.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export class AxesExtension implements SceneExtension {
  readonly claimedKinds = ['axes'] as const

  create(entity: SceneEntity, ctx: ExtensionContext): Renderable {
    if (!isThreeGpu(ctx.gpu)) return createStubRenderable(entity.id)
    return new AxesRenderable(entity.id)
  }
}

class AxesRenderable implements Renderable {
  readonly entityId: string
  private readonly mounted: MountedObject

  constructor(entityId: string) {
    this.entityId = entityId
    this.mounted = new MountedObject(entityId)
  }

  sync(entity: SceneEntity, ctx: ExtensionContext): void {
    if (!isThreeGpu(ctx.gpu)) return
    const pose = entityWorldPose(entity, ctx.tree)
    const visible = isEntityVisible(entity, ctx.layers)
    if (!this.mounted.current) {
      this.mounted.replace(ctx.gpu, createAxesObject(), pose, visible)
      return
    }
    this.mounted.update(pose, visible)
  }

  dispose(): void {
    this.mounted.dispose()
  }
}
