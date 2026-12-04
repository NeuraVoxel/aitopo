import { describe, expect, it } from 'vitest'
import { Network } from '../src/network/index.ts'
import {
  ADAS_KINDS,
  createAdasVehicle,
  installAdas,
} from '../experiments/adas-presenters/src/install-adas.ts'

describe('installAdas', () => {
  it('registers vehicle/lane overrides and disposer restores defaults', () => {
    const network = new Network({ defaultInteractions: false })
    const registry = network.getPresentationRegistry()
    const defaultNode = registry.resolve('3d', undefined, 'node')
    const uninstall = installAdas(network)
    const vehicle = registry.resolve('3d', ADAS_KINDS.vehicle, 'node')
    expect(vehicle).not.toBe(defaultNode)
    uninstall()
    expect(registry.resolve('3d', ADAS_KINDS.vehicle, 'node')).toBe(defaultNode)
  })

  it('createAdasVehicle sets type vehicle', () => {
    const node = createAdasVehicle({ id: 'ego', x: 1, y: 2 })
    expect(node.type).toBe('vehicle')
    expect(node.id).toBe('ego')
  })
})
