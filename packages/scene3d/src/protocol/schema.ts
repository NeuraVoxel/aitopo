import { z } from 'zod'
import type { SceneDocument } from './types.ts'

const vec3Schema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
})

const quatSchema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
  w: z.number(),
})

const poseSchema = z.object({
  position: vec3Schema,
  orientation: quatSchema,
})

const sceneFrameSchema = z.object({
  id: z.string().min(1),
  parentId: z.string().min(1).optional(),
  pose: poseSchema,
})

const sceneLayerSchema = z.object({
  id: z.string().min(1),
  visible: z.boolean().optional(),
  pickable: z.boolean().optional(),
})

const knownEntityKinds = ['group', 'mesh', 'instances', 'axes'] as const
const sceneEntityKindSchema = z.union([
  z.enum(knownEntityKinds),
  z.string().min(1),
])

const sceneEntitySchema = z.object({
  id: z.string().min(1),
  kind: sceneEntityKindSchema,
  frameId: z.string().min(1).optional(),
  layerId: z.string().min(1).optional(),
  pose: poseSchema.optional(),
  visible: z.boolean().optional(),
  pickable: z.boolean().optional(),
  params: z.record(z.string(), z.unknown()).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
})

const sceneCameraSchema = z.object({
  mode: z.literal('orbit'),
  target: vec3Schema,
  position: vec3Schema,
  up: vec3Schema.optional(),
})

const sceneMetaSchema = z.object({
  title: z.string().optional(),
  units: z.literal('m').optional(),
})

export const sceneDocumentSchema = z.object({
  version: z.literal(1),
  meta: sceneMetaSchema.optional(),
  layers: z.array(sceneLayerSchema).optional(),
  frames: z.array(sceneFrameSchema).optional(),
  entities: z.array(sceneEntitySchema),
  camera: sceneCameraSchema.optional(),
}) as z.ZodType<SceneDocument>

const scenePatchOpSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('addEntity'), entity: sceneEntitySchema }),
  z.object({
    op: z.literal('updateEntity'),
    id: z.string().min(1),
    patch: sceneEntitySchema.partial().omit({ id: true }),
  }),
  z.object({ op: z.literal('removeEntity'), id: z.string().min(1) }),
  z.object({ op: z.literal('upsertFrame'), frame: sceneFrameSchema }),
  z.object({ op: z.literal('removeFrame'), id: z.string().min(1) }),
  z.object({ op: z.literal('setCamera'), camera: sceneCameraSchema }),
  z.object({ op: z.literal('setLayer'), layer: sceneLayerSchema }),
])

/** Validated scene patch payload: ordered ops applied atomically. */
export const scenePatchSchema = z.object({
  ops: z.array(scenePatchOpSchema).min(1),
})

export type ScenePatchOp = z.infer<typeof scenePatchOpSchema>
export type ScenePatch = z.infer<typeof scenePatchSchema>