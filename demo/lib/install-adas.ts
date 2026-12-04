/**
 * ADAS vertical Presenter install for WebGL (and Canvas2D resolve) demo samples.
 */

import type { Network } from '../../src/network/index.ts'
import type { Presenter } from '../../src/presentation/index.ts'

export const ADAS_KINDS = {
  vehicle: 'vehicle',
  lane: 'lane',
} as const

export type AdasPresenter = Presenter & {
  readonly adasKind: 'vehicle' | 'lane'
  readonly fill: number
}

const vehiclePresenter: AdasPresenter = {
  adasKind: 'vehicle',
  fill: 0x38bdf8,
  paint() {
    /* ViewSet / WebGLRenderer paint; tint via applyAdasSceneTints on Runtime */
  },
}

const lanePresenter: AdasPresenter = {
  adasKind: 'lane',
  fill: 0x94a3b8,
  paint() {
    /* lane kind slot */
  },
}

/** Register ADAS kind-primary Presenters; returns disposer. */
export function installAdas(network: Network): () => void {
  const registry = network.getPresentationRegistry()
  registry.registerByKind(ADAS_KINDS.vehicle, vehiclePresenter)
  registry.registerByKind(ADAS_KINDS.lane, lanePresenter)
  return () => {
    registry.unregisterByKind(ADAS_KINDS.vehicle)
    registry.unregisterByKind(ADAS_KINDS.lane)
  }
}

/** Tint Runtime meshes after syncDocument for vehicle kinds. */
export function applyAdasSceneTints(network: Network): void {
  const runtime = network.getWebGLRuntime()
  if (runtime === null) return
  const registry = network.getPresentationRegistry()
  const mode = network.getRenderMode()
  for (const node of network.toJSON().nodes) {
    const presenter = registry.resolve(mode, node.type, 'node') as Presenter & {
      fill?: number
      adasKind?: string
    }
    if (presenter.adasKind !== 'vehicle' || typeof presenter.fill !== 'number') {
      continue
    }
    const obj = runtime.getObject(node.id) as
      | { material?: { color?: { set(c: number): void } } }
      | undefined
    obj?.material?.color?.set(presenter.fill)
  }
}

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
