import { entityWorldPose } from '../model/entity-pose.ts'
import { isEntityVisible } from '../model/visibility.ts'
import type { Pose, SceneEntity } from '../protocol/types.ts'
import { isThreeGpu } from '../render/three/gpu.ts'
import { MountedObject } from '../render/three/mounted-object.ts'
import { createInstancesObject, writeInstanceMatrices } from '../render/three/objects.ts'
import { createStubRenderable } from './stub-renderable.ts'
import type { ExtensionContext, Renderable, SceneExtension } from './types.ts'

export type InstancePrimitive = 'box' | 'sphere'

export interface InstancesParams {
  readonly primitive: InstancePrimitive
  readonly poses: readonly Pose[]
}

export class InstancesExtension implements SceneExtension {
  readonly claimedKinds = ['instances'] as const

  create(entity: SceneEntity, ctx: ExtensionContext): Renderable {
    if (!isThreeGpu(ctx.gpu)) return createStubRenderable(entity.id)
    return new InstancesRenderable(entity.id)
  }
}

class InstancesRenderable implements Renderable {
  readonly entityId: string
  private readonly mounted: MountedObject
  private signature = ''

  constructor(entityId: string) {
    this.entityId = entityId
    this.mounted = new MountedObject(entityId)
  }

  sync(entity: SceneEntity, ctx: ExtensionContext): void {
    if (!isThreeGpu(ctx.gpu)) return
    const resolved = resolveInstancesParams(entity)
    if (!resolved.ok) {
      ctx.reportError?.(resolved.message)
      return
    }
    const world = entityWorldPose(entity, ctx.tree)
    const visible = isEntityVisible(entity, ctx.layers)
    if (resolved.poses.length === 0) {
      this.signature = ''
      this.mounted.detach()
      return
    }
    const signature = `${resolved.primitive}:${resolved.poses.length}`
    if (this.mounted.current && signature === this.signature && writeInstanceMatrices(this.mounted.current, resolved.poses)) {
      this.mounted.update(world, visible)
      return
    }
    const object = createInstancesObject({ primitive: resolved.primitive, poses: resolved.poses })
    if (!object) return
    this.signature = signature
    this.mounted.replace(ctx.gpu, object, world, visible)
  }

  dispose(): void {
    this.mounted.dispose()
  }
}

function resolveInstancesParams(
  entity: SceneEntity,
): { ok: true; primitive: InstancePrimitive; poses: readonly Pose[] } | { ok: false; message: string } {
  const params = entity.params
  const primitive = params?.primitive
  if (primitive !== 'box' && primitive !== 'sphere') {
    return { ok: false, message: `Instances "${entity.id}" params.primitive must be "box" or "sphere"` }
  }
  const poses = params?.poses
  if (!Array.isArray(poses)) {
    return { ok: false, message: `Instances "${entity.id}" params.poses must be an array of poses` }
  }
  const parsed: Pose[] = []
  for (let index = 0; index < poses.length; index++) {
    const pose = asPose(poses[index])
    if (!pose) {
      return { ok: false, message: `Instances "${entity.id}" params.poses[${index}] must be a pose` }
    }
    parsed.push(pose)
  }
  return { ok: true, primitive, poses: parsed }
}

function asPose(value: unknown): Pose | null {
  if (value === null || typeof value !== 'object') return null
  const record = value as { position?: unknown; orientation?: unknown }
  const position = asVec3(record.position)
  const orientation = asQuat(record.orientation)
  if (!position || !orientation) return null
  return { position, orientation }
}

function asVec3(value: unknown): { x: number; y: number; z: number } | null {
  if (!isFiniteComponents(value, ['x', 'y', 'z'])) return null
  return { x: value.x, y: value.y, z: value.z }
}

function asQuat(value: unknown): { x: number; y: number; z: number; w: number } | null {
  if (!isFiniteComponents(value, ['x', 'y', 'z', 'w'])) return null
  return { x: value.x, y: value.y, z: value.z, w: value.w }
}

function isFiniteComponents<Key extends string>(
  value: unknown,
  keys: readonly Key[],
): value is Record<Key, number> {
  if (value === null || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return keys.every((key) => typeof record[key] === 'number' && Number.isFinite(record[key]))
}
