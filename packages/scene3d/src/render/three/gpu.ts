/**
 * Opaque bag passed through `ExtensionContext.gpu`.
 * Only `src/render/three/` constructs the objects stored here.
 */
export interface ThreeGpu {
  readonly scene: unknown
  registerPickObject(entityId: string, object: unknown): void
  unregisterPickObject(entityId: string): void
}

export function isThreeGpu(gpu: unknown): gpu is ThreeGpu {
  if (gpu === null || typeof gpu !== 'object') return false
  const bag = gpu as Partial<ThreeGpu>
  return (
    'scene' in bag &&
    typeof bag.registerPickObject === 'function' &&
    typeof bag.unregisterPickObject === 'function'
  )
}
