import type { TransformTree } from '../model/transform-tree.ts'
import type { SceneEntity } from '../protocol/types.ts'
import type { Renderer } from '../render/types.ts'

export interface ExtensionContext {
  readonly renderer: Renderer
  readonly tree: TransformTree
  /** Adapter-private handle bag; typed as unknown at public seam */
  readonly gpu: unknown
}

export interface Renderable {
  readonly entityId: string
  sync(entity: SceneEntity, ctx: ExtensionContext): void
  dispose(): void
  /** Optional pick token; host maps token → entityId */
  pickId?: number
}

export interface SceneExtension {
  readonly claimedKinds: readonly string[]
  create(entity: SceneEntity, ctx: ExtensionContext): Renderable
}