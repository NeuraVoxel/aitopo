import { assertEntityFrameIds, assertFrameGraph } from './frame-graph.ts'
import { sceneDocumentSchema } from './schema.ts'
import type { SceneDocument, SceneEntity } from './types.ts'

/** Identity orientation (no rotation). */
export const IDENTITY_ORIENTATION = { x: 0, y: 0, z: 0, w: 1 } as const

/** Origin position. */
export const IDENTITY_POSITION = { x: 0, y: 0, z: 0 } as const

/** Default pose for frames and entities. */
export const IDENTITY_POSE = {
  position: IDENTITY_POSITION,
  orientation: IDENTITY_ORIENTATION,
} as const

/**
 * Validate and return a SceneDocument.
 * @param input - unknown JSON value.
 * @returns parsed document.
 * @throws when validation fails, including a frame cycle or an entity frameId that does not resolve.
 */
export function parseSceneDocument(input: unknown): SceneDocument {
  const result = sceneDocumentSchema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    const path = issue?.path.join('.') || '(root)'
    const message = issue?.message ?? 'invalid document'
    throw new Error(`SceneDocument parse failed at ${path}: ${message}`)
  }
  const doc = result.data
  assertUniqueEntityIds(doc.entities)
  assertFrameGraph(doc.frames ?? [])
  assertEntityFrameIds(doc)
  return doc
}

function assertUniqueEntityIds(entities: readonly SceneEntity[]): void {
  const seen = new Set<string>()
  for (const entity of entities) {
    if (seen.has(entity.id)) {
      throw new Error(`duplicate entity id "${entity.id}"`)
    }
    seen.add(entity.id)
  }
}
