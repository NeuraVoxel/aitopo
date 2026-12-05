/**
 * Compute inverse ScenePatch ops from a pre-apply document snapshot.
 */

import { applyScenePatch, type ScenePatch, type ScenePatchOp } from './patch.ts'
import type {
  Pose,
  SceneCamera,
  SceneDocument,
  SceneEntity,
  SceneFrame,
  SceneLayer,
} from './types.ts'

/**
 * Inverse of one op against the document state before that op runs.
 * @param beforeDoc - document prior to `op`.
 * @param op - forward op.
 * @returns one op, several ops, or `[]` when undo is not representable.
 */
export function invertSceneOp(
  beforeDoc: SceneDocument,
  op: ScenePatchOp,
): ScenePatchOp | ScenePatchOp[] {
  switch (op.op) {
    case 'addEntity':
      return { op: 'removeEntity', id: op.entity.id }
    case 'removeEntity': {
      const entity = beforeDoc.entities.find(e => e.id === op.id)
      if (entity === undefined) throw new Error(`invert removeEntity: missing id ${op.id}`)
      return { op: 'addEntity', entity: cloneEntity(entity) }
    }
    case 'updateEntity': {
      const entity = beforeDoc.entities.find(e => e.id === op.id)
      if (entity === undefined) throw new Error(`invert updateEntity: missing id ${op.id}`)
      return { op: 'updateEntity', id: op.id, patch: invertEntityPatch(entity, op.patch) }
    }
    case 'upsertFrame': {
      const frames = beforeDoc.frames ?? []
      const existing = frames.find(f => f.id === op.frame.id)
      if (existing === undefined) {
        return { op: 'removeFrame', id: op.frame.id }
      }
      return { op: 'upsertFrame', frame: cloneFrame(existing) }
    }
    case 'removeFrame': {
      const frame = (beforeDoc.frames ?? []).find(f => f.id === op.id)
      if (frame === undefined) throw new Error(`invert removeFrame: missing id ${op.id}`)
      return { op: 'upsertFrame', frame: cloneFrame(frame) }
    }
    case 'setCamera': {
      if (beforeDoc.camera === undefined) return []
      return { op: 'setCamera', camera: cloneCamera(beforeDoc.camera) }
    }
    case 'setLayer': {
      const layers = beforeDoc.layers ?? []
      const existing = layers.find(l => l.id === op.layer.id)
      if (existing === undefined) {
        return []
      }
      return { op: 'setLayer', layer: cloneLayer(existing) }
    }
    default: {
      const _exhaustive: never = op
      throw new Error(`unhandled invert scene op: ${JSON.stringify(_exhaustive)}`)
    }
  }
}

/**
 * Inverse ops for a whole patch (reverse order, each against its pre-op doc).
 * @param beforeDoc - document prior to the patch.
 * @param patch - forward patch.
 * @returns inverse ops (may be empty when every forward op is skipped).
 */
export function invertScenePatch(beforeDoc: SceneDocument, patch: ScenePatch): ScenePatchOp[] {
  let doc = beforeDoc
  const perOp: ScenePatchOp[][] = []
  for (const op of patch.ops) {
    perOp.push(asOpList(invertSceneOp(doc, op)))
    doc = applyScenePatch(doc, { ops: [op] })
  }
  const out: ScenePatchOp[] = []
  for (let i = perOp.length - 1; i >= 0; i -= 1) {
    out.push(...perOp[i]!)
  }
  return out
}

function asOpList(inv: ScenePatchOp | ScenePatchOp[]): ScenePatchOp[] {
  return Array.isArray(inv) ? inv : [inv]
}

type UpdateEntityPatch = Extract<ScenePatchOp, { op: 'updateEntity' }>['patch']

function invertEntityPatch(entity: SceneEntity, patch: UpdateEntityPatch): UpdateEntityPatch {
  const inv: UpdateEntityPatch = {}
  if (patch.kind !== undefined) inv.kind = entity.kind
  if (patch.frameId !== undefined && entity.frameId !== undefined) inv.frameId = entity.frameId
  if (patch.layerId !== undefined && entity.layerId !== undefined) inv.layerId = entity.layerId
  if (patch.pose !== undefined && entity.pose !== undefined) inv.pose = clonePose(entity.pose)
  if (patch.visible !== undefined && entity.visible !== undefined) inv.visible = entity.visible
  if (patch.pickable !== undefined && entity.pickable !== undefined) inv.pickable = entity.pickable
  if (patch.params !== undefined && entity.params !== undefined) inv.params = { ...entity.params }
  if (patch.data !== undefined && entity.data !== undefined) inv.data = { ...entity.data }
  return inv
}

function cloneEntity(entity: SceneEntity): SceneEntity {
  return {
    id: entity.id,
    kind: entity.kind,
    ...(entity.frameId !== undefined ? { frameId: entity.frameId } : {}),
    ...(entity.layerId !== undefined ? { layerId: entity.layerId } : {}),
    ...(entity.pose !== undefined ? { pose: clonePose(entity.pose) } : {}),
    ...(entity.visible !== undefined ? { visible: entity.visible } : {}),
    ...(entity.pickable !== undefined ? { pickable: entity.pickable } : {}),
    ...(entity.params !== undefined ? { params: { ...entity.params } } : {}),
    ...(entity.data !== undefined ? { data: { ...entity.data } } : {}),
  }
}

function cloneFrame(frame: SceneFrame): SceneFrame {
  return {
    id: frame.id,
    ...(frame.parentId !== undefined ? { parentId: frame.parentId } : {}),
    pose: clonePose(frame.pose),
  }
}

function cloneLayer(layer: SceneLayer): SceneLayer {
  return {
    id: layer.id,
    ...(layer.visible !== undefined ? { visible: layer.visible } : {}),
    ...(layer.pickable !== undefined ? { pickable: layer.pickable } : {}),
  }
}

function cloneCamera(camera: SceneCamera): SceneCamera {
  return {
    mode: camera.mode,
    target: { ...camera.target },
    position: { ...camera.position },
    ...(camera.up !== undefined ? { up: { ...camera.up } } : {}),
  }
}

function clonePose(pose: Pose): Pose {
  return {
    position: { ...pose.position },
    orientation: { ...pose.orientation },
  }
}