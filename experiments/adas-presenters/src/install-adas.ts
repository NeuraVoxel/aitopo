/**
 * ADAS business Presenter registration (geometric defaults stay as fallback).
 */

import type { Network } from '../../../src/network/index.ts'
import type { Presenter } from '../../../src/presentation/index.ts'

const ADAS_KINDS = {
  vehicle: 'vehicle',
  lane: 'lane',
} as const

const vehicle2d: Presenter = {
  paint() {
    /* demo: Canvas2D path still uses ViewSet; slot marks override resolution */
  },
}

const vehicle3d: Presenter = {
  paint() {
    /* demo: WebGLRenderer.drawNode still owns Cube mesh; override is registry-visible */
  },
}

const lane2d: Presenter = {
  paint() {
    /* lane ribbon 2d override slot */
  },
}

const lane3d: Presenter = {
  paint() {
    /* lane ribbon 3d override slot */
  },
}

/**
 * Register ADAS kind Presenters for 2d/3d. Returns disposer that restores
 * geometric defaults for those kinds (unregister overrides only).
 */
export function installAdas(network: Network): () => void {
  const registry = network.getPresentationRegistry()
  registry.register('2d', ADAS_KINDS.vehicle, vehicle2d)
  registry.register('3d', ADAS_KINDS.vehicle, vehicle3d)
  registry.register('2d', ADAS_KINDS.lane, lane2d)
  registry.register('3d', ADAS_KINDS.lane, lane3d)
  return () => {
    registry.unregister('2d', ADAS_KINDS.vehicle)
    registry.unregister('3d', ADAS_KINDS.vehicle)
    registry.unregister('2d', ADAS_KINDS.lane)
    registry.unregister('3d', ADAS_KINDS.lane)
  }
}

export { ADAS_KINDS }

/** Factory helper — `type: 'vehicle'` for Presenter lookup. */
export function createAdasVehicle(partial: {
  readonly id: string
  readonly x?: number
  readonly y?: number
  readonly pose?: {
    readonly x: number
    readonly y: number
    readonly z: number
    readonly yaw?: number
  }
}): {
  readonly id: string
  readonly type: 'vehicle'
  readonly label: string
  readonly x?: number
  readonly y?: number
  readonly pose?: {
    readonly x: number
    readonly y: number
    readonly z: number
    readonly yaw?: number
  }
} {
  return {
    id: partial.id,
    type: 'vehicle',
    label: '',
    ...(partial.x !== undefined ? { x: partial.x } : {}),
    ...(partial.y !== undefined ? { y: partial.y } : {}),
    ...(partial.pose !== undefined ? { pose: partial.pose } : {}),
  }
}
