export const SCENE3D_PACKAGE = '@neuravoxel/aitopo-scene3d' as const

export type {
  Pose,
  Quat,
  SceneCamera,
  SceneDocument,
  SceneEntity,
  SceneEntityKind,
  SceneFrame,
  SceneLayer,
  Vec3,
} from './protocol/index.ts'
export {
  applyScenePatch,
  IDENTITY_ORIENTATION,
  IDENTITY_POSE,
  IDENTITY_POSITION,
  invertSceneOp,
  invertScenePatch,
  parseSceneDocument,
  sceneDocumentSchema,
  scenePatchSchema,
} from './protocol/index.ts'
export type { ScenePatch, ScenePatchOp } from './protocol/index.ts'
export { SceneHost } from './host/scene-host.ts'
export type { SceneHostEvent, SceneHostOptions } from './host/scene-host.ts'
export { NoopMessageProjection } from './projection/noop.ts'
export type { MessageEvent, MessageProjection } from './projection/types.ts'
export { NullRenderer } from './render/null-renderer.ts'
export type { Renderer } from './render/types.ts'