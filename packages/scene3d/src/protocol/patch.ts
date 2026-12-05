/**
 * Immutable ScenePatch application on SceneDocument.
 */

import { IDENTITY_ORIENTATION, IDENTITY_POSITION } from './parse.ts'
import { scenePatchSchema, type ScenePatch, type ScenePatchOp } from './schema.ts'
import type {
  Pose,
  SceneCamera,
  SceneDocument,
  SceneEntity,
  SceneEntityKind,
  SceneFrame,
  SceneLayer,
} from './types.ts'

export type { ScenePatch, ScenePatchOp }

/**
 * Apply a structural patch to a scene document; returns a new document.
 * @param doc - current document (not mutated).
 * @param patch - ops list (validated).
 * @returns next document.
 * @throws on invalid patch or missing referents.
 */
export function applyScenePatch(doc: SceneDocument, patch: unknown): SceneDocument {
  const parsed = scenePatchSchema.safeParse(patch)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const path = issue?.path.join('.') || '(root)'
    throw new Error(`ScenePatch parse failed at ${path}: ${issue?.message ?? 'invalid patch'}`)
  }
  let next = structuredClone(doc)
  for (const op of parsed.data.ops) {
    next = applySceneOp(next, op)
  }
  assertFrameGraph(next.frames ?? [])
  return next
}

function applySceneOp(doc: SceneDocument, op: ScenePatchOp): SceneDocument {
  switch (op.op) {
    case 'addEntity': {
      if (doc.entities.some(e => e.id === op.entity.id)) {
        throw new Error(`addEntity: duplicate id ${op.entity.id}`)
      }
      return { ...doc, entities: [...doc.entities, asEntityFromPatch(op.entity)] }
    }
    case 'updateEntity': {
      const index = doc.entities.findIndex(e => e.id === op.id)
      if (index < 0) throw new Error(`updateEntity: missing id ${op.id}`)
      const entities = doc.entities.slice()
      entities[index] = mergeEntity(doc.entities[index]!, op.patch)
      return { ...doc, entities }
    }
    case 'removeEntity': {
      if (!doc.entities.some(e => e.id === op.id)) {
        throw new Error(`removeEntity: missing id ${op.id}`)
      }
      return { ...doc, entities: doc.entities.filter(e => e.id !== op.id) }
    }
    case 'upsertFrame': {
      const frames = [...(doc.frames ?? [])]
      const index = frames.findIndex(f => f.id === op.frame.id)
      const frame = asFrameFromPatch(op.frame)
      if (index < 0) {
        frames.push(frame)
      } else {
        frames[index] = frame
      }
      return { ...doc, frames }
    }
    case 'removeFrame': {
      const frames = doc.frames ?? []
      if (!frames.some(f => f.id === op.id)) {
        throw new Error(`removeFrame: missing id ${op.id}`)
      }
      return { ...doc, frames: frames.filter(f => f.id !== op.id) }
    }
    case 'setCamera':
      return { ...doc, camera: asCameraFromPatch(op.camera) }
    case 'setLayer': {
      const layers = [...(doc.layers ?? [])]
      const index = layers.findIndex(l => l.id === op.layer.id)
      const layer = asLayerFromPatch(op.layer)
      if (index < 0) {
        layers.push(layer)
      } else {
        layers[index] = layer
      }
      return { ...doc, layers }
    }
    default: {
      const _exhaustive: never = op
      throw new Error(`unhandled scene patch op: ${JSON.stringify(_exhaustive)}`)
    }
  }
}

type PatchEntity = Extract<ScenePatchOp, { op: 'addEntity' }>['entity']
type PatchFrame = Extract<ScenePatchOp, { op: 'upsertFrame' }>['frame']
type PatchLayer = Extract<ScenePatchOp, { op: 'setLayer' }>['layer']
type PatchCamera = Extract<ScenePatchOp, { op: 'setCamera' }>['camera']

function asEntity(raw: SceneEntity): SceneEntity {
  return {
    id: raw.id,
    kind: raw.kind,
    ...(raw.frameId !== undefined ? { frameId: raw.frameId } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.pose !== undefined ? { pose: clonePose(raw.pose) } : {}),
    ...(raw.visible !== undefined ? { visible: raw.visible } : {}),
    ...(raw.pickable !== undefined ? { pickable: raw.pickable } : {}),
    ...(raw.params !== undefined ? { params: { ...raw.params } } : {}),
    ...(raw.data !== undefined ? { data: { ...raw.data } } : {}),
  }
}

function asEntityFromPatch(raw: PatchEntity): SceneEntity {
  return asEntity({
    id: raw.id,
    kind: raw.kind as SceneEntityKind,
    ...(raw.frameId !== undefined ? { frameId: raw.frameId } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.pose !== undefined ? { pose: raw.pose } : {}),
    ...(raw.visible !== undefined ? { visible: raw.visible } : {}),
    ...(raw.pickable !== undefined ? { pickable: raw.pickable } : {}),
    ...(raw.params !== undefined ? { params: raw.params } : {}),
    ...(raw.data !== undefined ? { data: raw.data } : {}),
  })
}

type UpdateEntityPatch = Extract<ScenePatchOp, { op: 'updateEntity' }>['patch']

function mergeEntity(current: SceneEntity, patch: UpdateEntityPatch): SceneEntity {
  const kind: SceneEntityKind = patch.kind ?? current.kind
  const frameId = patch.frameId ?? current.frameId
  const layerId = patch.layerId ?? current.layerId
  const pose = patch.pose !== undefined ? mergePose(current.pose, patch.pose) : current.pose
  const visible = patch.visible ?? current.visible
  const pickable = patch.pickable ?? current.pickable
  const params = patch.params !== undefined
    ? { ...patch.params }
    : (current.params !== undefined ? { ...current.params } : undefined)
  const data = patch.data !== undefined
    ? { ...patch.data }
    : (current.data !== undefined ? { ...current.data } : undefined)
  return asEntity({
    id: current.id,
    kind,
    ...(frameId !== undefined ? { frameId } : {}),
    ...(layerId !== undefined ? { layerId } : {}),
    ...(pose !== undefined ? { pose } : {}),
    ...(visible !== undefined ? { visible } : {}),
    ...(pickable !== undefined ? { pickable } : {}),
    ...(params !== undefined ? { params } : {}),
    ...(data !== undefined ? { data } : {}),
  })
}

function mergePose(current: Pose | undefined, patch: Pose): Pose {
  const base = current ?? { position: IDENTITY_POSITION, orientation: IDENTITY_ORIENTATION }
  return {
    position: patch.position ?? base.position,
    orientation: patch.orientation ?? base.orientation,
  }
}

function clonePose(pose: Pose): Pose {
  return {
    position: { ...pose.position },
    orientation: { ...pose.orientation },
  }
}

function asFrame(raw: SceneFrame): SceneFrame {
  return {
    id: raw.id,
    ...(raw.parentId !== undefined ? { parentId: raw.parentId } : {}),
    pose: clonePose(raw.pose),
  }
}

function asFrameFromPatch(raw: PatchFrame): SceneFrame {
  return asFrame({
    id: raw.id,
    ...(raw.parentId !== undefined ? { parentId: raw.parentId } : {}),
    pose: raw.pose,
  })
}

function asLayer(raw: SceneLayer): SceneLayer {
  return {
    id: raw.id,
    ...(raw.visible !== undefined ? { visible: raw.visible } : {}),
    ...(raw.pickable !== undefined ? { pickable: raw.pickable } : {}),
  }
}

function asLayerFromPatch(raw: PatchLayer): SceneLayer {
  return asLayer({
    id: raw.id,
    ...(raw.visible !== undefined ? { visible: raw.visible } : {}),
    ...(raw.pickable !== undefined ? { pickable: raw.pickable } : {}),
  })
}

function asCamera(raw: SceneCamera): SceneCamera {
  return {
    mode: raw.mode,
    target: { ...raw.target },
    position: { ...raw.position },
    ...(raw.up !== undefined ? { up: { ...raw.up } } : {}),
  }
}

function asCameraFromPatch(raw: PatchCamera): SceneCamera {
  return asCamera({
    mode: raw.mode,
    target: raw.target,
    position: raw.position,
    ...(raw.up !== undefined ? { up: raw.up } : {}),
  })
}

function assertFrameGraph(frames: readonly SceneFrame[]): void {
  const seen = new Set<string>()
  for (const frame of frames) {
    if (seen.has(frame.id)) {
      throw new Error(`duplicate frame id "${frame.id}"`)
    }
    seen.add(frame.id)
  }
  const byId = new Map(frames.map(f => [f.id, f] as const))
  for (const frame of frames) {
    if (frame.parentId === undefined) continue
    if (!byId.has(frame.parentId)) {
      throw new Error(
        `SceneFrame ${frame.id}: parentId ${frame.parentId} not found`,
      )
    }
  }
}