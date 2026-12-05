import { entityWorldPose } from '../model/entity-pose.ts'
import { isEntityVisible } from '../model/visibility.ts'
import type { Pose, SceneEntity } from '../protocol/types.ts'
import { isThreeGpu } from '../render/three/gpu.ts'
import { MountedObject } from '../render/three/mounted-object.ts'
import { createPrimitiveMesh, disposeObject } from '../render/three/objects.ts'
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

type MeshSpec =
  | { readonly kind: 'uri'; readonly uri: string }
  | {
      readonly kind: 'primitive'
      readonly primitive: MeshPrimitive
      readonly size?: readonly [number, number, number]
      readonly radius?: number
    }

export class MeshExtension implements SceneExtension {
  readonly claimedKinds = ['mesh'] as const

  create(entity: SceneEntity, ctx: ExtensionContext): Renderable {
    if (!isThreeGpu(ctx.gpu)) return createStubRenderable(entity.id)
    return new MeshRenderable(entity.id)
  }
}

class MeshRenderable implements Renderable {
  readonly entityId: string
  private readonly mounted: MountedObject
  private signature = ''
  private uri: string | undefined
  private loading = false
  private generation = 0
  private queuedPose: Pose | undefined
  private queuedVisible = true

  constructor(entityId: string) {
    this.entityId = entityId
    this.mounted = new MountedObject(entityId)
  }

  sync(entity: SceneEntity, ctx: ExtensionContext): void {
    if (!isThreeGpu(ctx.gpu)) return
    const resolved = resolveMeshParams(entity)
    if (!resolved.ok) {
      ctx.reportError?.(resolved.message)
      return
    }
    const pose = entityWorldPose(entity, ctx.tree)
    const visible = isEntityVisible(entity, ctx.layers)
    if (resolved.spec.kind === 'uri') {
      this.syncUri(entity.id, ctx, resolved.spec.uri, pose, visible)
      return
    }
    this.cancelLoad()
    const spec = resolved.spec
    const signature = primitiveSignature(spec)
    if (!this.mounted.current || signature !== this.signature) {
      this.signature = signature
      this.mounted.replace(
        ctx.gpu,
        createPrimitiveMesh({
          primitive: spec.primitive,
          ...(spec.size ? { size: spec.size } : {}),
          ...(spec.radius !== undefined ? { radius: spec.radius } : {}),
        }),
        pose,
        visible,
      )
      return
    }
    this.mounted.update(pose, visible)
  }

  dispose(): void {
    this.generation += 1
    this.loading = false
    this.mounted.dispose()
  }

  private cancelLoad(): void {
    if (this.uri === undefined && !this.loading) return
    this.generation += 1
    this.loading = false
    this.uri = undefined
    this.mounted.detach()
  }

  private syncUri(entityId: string, ctx: ExtensionContext, uri: string, pose: Pose, visible: boolean): void {
    if (!isThreeGpu(ctx.gpu)) return
    this.signature = ''
    this.queuedPose = pose
    this.queuedVisible = visible
    if (this.uri === uri && this.mounted.current) {
      this.mounted.update(pose, visible)
      return
    }
    if (this.uri === uri && this.loading) return
    this.uri = uri
    this.mounted.detach()
    const generation = ++this.generation
    const load = ctx.loadGltf
    if (!load) {
      this.loading = false
      ctx.reportError?.(`Mesh "${entityId}" uri requires an asset loader`)
      return
    }
    this.loading = true
    load(uri).then(
      (root) => {
        if (generation !== this.generation || this.mounted.isDisposed) {
          disposeObject(root)
          return
        }
        if (!isThreeGpu(ctx.gpu)) return
        this.loading = false
        this.mounted.replace(ctx.gpu, root, this.queuedPose ?? pose, this.queuedVisible)
        ctx.requestFrame?.()
      },
      (cause: unknown) => {
        if (generation !== this.generation || this.mounted.isDisposed) return
        this.loading = false
        const detail = cause instanceof Error ? cause.message : String(cause)
        ctx.reportError?.(`Failed to load mesh "${entityId}": ${detail}`, cause)
      },
    )
  }
}

function resolveMeshParams(entity: SceneEntity): { ok: true; spec: MeshSpec } | { ok: false; message: string } {
  const params = entity.params
  if (params && 'uri' in params && params.uri !== undefined) {
    if (typeof params.uri !== 'string') {
      return { ok: false, message: `Mesh "${entity.id}" params.uri must be a string` }
    }
    if (params.uri.length > 0) {
      return { ok: true, spec: { kind: 'uri', uri: params.uri } }
    }
  }
  const primitive = params?.primitive ?? 'box'
  if (primitive !== 'box' && primitive !== 'sphere') {
    return { ok: false, message: `Mesh "${entity.id}" params.primitive must be "box" or "sphere"` }
  }
  let size: readonly [number, number, number] | undefined
  if (params && 'size' in params && params.size !== undefined) {
    if (!isSize(params.size)) {
      return { ok: false, message: `Mesh "${entity.id}" params.size must be three positive numbers` }
    }
    size = params.size
  }
  let radius: number | undefined
  if (params && 'radius' in params && params.radius !== undefined) {
    if (typeof params.radius !== 'number' || !Number.isFinite(params.radius) || params.radius <= 0) {
      return { ok: false, message: `Mesh "${entity.id}" params.radius must be a positive number` }
    }
    radius = params.radius
  }
  return {
    ok: true,
    spec: {
      kind: 'primitive',
      primitive,
      ...(size ? { size } : {}),
      ...(radius !== undefined ? { radius } : {}),
    },
  }
}

function primitiveSignature(spec: Extract<MeshSpec, { kind: 'primitive' }>): string {
  const size = spec.size ? spec.size.join(',') : ''
  const radius = spec.radius ?? ''
  return `${spec.primitive}:${size}:${radius}`
}

function isSize(value: unknown): value is readonly [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) return false
  return value.every((entry) => typeof entry === 'number' && Number.isFinite(entry) && entry > 0)
}
