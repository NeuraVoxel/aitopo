import { IDENTITY_POSE } from '../protocol/parse.ts'
import type { Pose, SceneEntity } from '../protocol/types.ts'
import { composePoses } from './math.ts'
import type { TransformTree } from './transform-tree.ts'

/** Entity pose in world. Missing `frameId` keeps the local pose (world when the root is identity). */
export function entityWorldPose(entity: SceneEntity, tree: TransformTree): Pose {
  const local = entity.pose ?? IDENTITY_POSE
  if (!entity.frameId) return local
  return composePoses(tree.poseInWorld(entity.frameId), local)
}
