import { isEntityPickable } from '../model/visibility.ts'
import type { SceneDocument } from '../protocol/types.ts'

/**
 * First hit that is still visible and pickable.
 * `hitIds` is nearest-first from the renderer; this function does not raycast.
 */
export function firstPickableHit(
  hitIds: readonly string[],
  doc: Pick<SceneDocument, 'entities' | 'layers'>,
): string | null {
  const byId = new Map(doc.entities.map((entity) => [entity.id, entity]))
  for (const id of hitIds) {
    const entity = byId.get(id)
    if (!entity) continue
    if (!isEntityPickable(entity, doc.layers)) continue
    return id
  }
  return null
}
