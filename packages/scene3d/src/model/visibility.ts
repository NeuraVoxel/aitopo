import type { SceneEntity, SceneLayer } from '../protocol/types.ts'

/** Entity and layer `visible === false` both hide the entity. Missing flags stay visible. */
export function isEntityVisible(entity: SceneEntity, layers?: readonly SceneLayer[]): boolean {
  if (entity.visible === false) return false
  const layer = findLayer(layers, entity.layerId)
  if (layer?.visible === false) return false
  return true
}

/** Hidden entities are not pickable. Entity or layer `pickable === false` also rejects the hit. */
export function isEntityPickable(entity: SceneEntity, layers?: readonly SceneLayer[]): boolean {
  if (!isEntityVisible(entity, layers)) return false
  if (entity.pickable === false) return false
  const layer = findLayer(layers, entity.layerId)
  if (layer?.pickable === false) return false
  return true
}

function findLayer(layers: readonly SceneLayer[] | undefined, layerId: string | undefined): SceneLayer | undefined {
  if (!layerId || !layers) return undefined
  return layers.find((layer) => layer.id === layerId)
}
