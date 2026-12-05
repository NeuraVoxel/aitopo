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
  IDENTITY_ORIENTATION,
  IDENTITY_POSE,
  IDENTITY_POSITION,
  parseSceneDocument,
  sceneDocumentSchema,
} from './protocol/index.ts'