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