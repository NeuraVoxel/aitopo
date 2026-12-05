import type { SceneDocument, SceneFrame } from './types.ts'

/** Synthetic root. `TransformTree` inserts this frame when the document omits it. */
const ROOT_FRAME_ID = 'world'

/**
 * Unique frame ids, resolvable parents, and an acyclic parent chain.
 * A frame whose id is `world` has no parent, matching `TransformTree`.
 * @param frames - document frames.
 * @throws on a duplicate id, an unknown parentId, or a parent cycle.
 */
export function assertFrameGraph(frames: readonly SceneFrame[]): void {
  const seen = new Set<string>()
  for (const frame of frames) {
    if (seen.has(frame.id)) {
      throw new Error(`duplicate frame id "${frame.id}"`)
    }
    seen.add(frame.id)
  }
  const byId = new Map(frames.map(frame => [frame.id, frame] as const))
  for (const frame of frames) {
    if (frame.parentId === undefined) continue
    if (!byId.has(frame.parentId)) {
      throw new Error(`SceneFrame ${frame.id}: parentId ${frame.parentId} not found`)
    }
  }
  assertNoFrameCycles(byId)
}

/**
 * Every entity `frameId` names a declared frame or the synthetic `world` root.
 * @param doc - document whose entities are checked.
 * @throws when a frameId does not resolve.
 */
export function assertEntityFrameIds(doc: SceneDocument): void {
  const ids = new Set((doc.frames ?? []).map(frame => frame.id))
  ids.add(ROOT_FRAME_ID)
  for (const entity of doc.entities) {
    if (entity.frameId === undefined) continue
    if (!ids.has(entity.frameId)) {
      throw new Error(`SceneEntity ${entity.id}: frameId ${entity.frameId} not found`)
    }
  }
}

function assertNoFrameCycles(byId: ReadonlyMap<string, SceneFrame>): void {
  const visiting = new Set<string>()
  const visited = new Set<string>()

  const parentOf = (id: string): string | null => {
    const frame = byId.get(id)
    if (!frame || frame.id === ROOT_FRAME_ID) return null
    return frame.parentId ?? ROOT_FRAME_ID
  }

  const visit = (id: string): void => {
    if (visited.has(id)) return
    if (visiting.has(id)) {
      throw new Error(`SceneFrame ${id}: cycle in parent chain`)
    }
    visiting.add(id)
    const parent = parentOf(id)
    if (parent !== null) visit(parent)
    visiting.delete(id)
    visited.add(id)
  }

  for (const id of byId.keys()) visit(id)
}
