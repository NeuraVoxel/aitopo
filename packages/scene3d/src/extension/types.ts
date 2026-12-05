import type { TransformTree } from '../model/transform-tree.ts'
import type { SceneEntity, SceneLayer } from '../protocol/types.ts'
import type { Renderer } from '../render/types.ts'

export interface ExtensionContext {
  readonly renderer: Renderer
  readonly tree: TransformTree
  /** Adapter-private handle bag; typed as unknown at public seam */
  readonly gpu: unknown
  /** Present when the document defines layers. Omitted otherwise. */
  readonly layers?: readonly SceneLayer[]
  /** glTF fetch. Mesh `params.uri` calls this on the Three path. */
  readonly loadGltf?: (uri: string) => Promise<unknown>
  /** Host surfaces asset failures as `{ type: 'error' }`. */
  readonly reportError?: (message: string, cause?: unknown) => void
  /** Ask the host to draw again after an async load. */
  readonly requestFrame?: () => void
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
