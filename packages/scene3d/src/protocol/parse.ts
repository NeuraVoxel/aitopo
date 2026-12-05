import { sceneDocumentSchema } from './schema.ts'
import type { SceneDocument, SceneEntity, SceneFrame } from './types.ts'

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
 * @throws when validation fails.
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
  assertUniqueFrameIds(doc.frames ?? [])
  assertFrameParentIds(doc.frames ?? [])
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

function assertUniqueFrameIds(frames: readonly SceneFrame[]): void {
  const seen = new Set<string>()
  for (const frame of frames) {
    if (seen.has(frame.id)) {
      throw new Error(`duplicate frame id "${frame.id}"`)
    }
    seen.add(frame.id)
  }
}

function assertFrameParentIds(frames: readonly SceneFrame[]): void {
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