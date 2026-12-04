import { describe, expect, it } from 'vitest'
import {
  PresentationRegistry,
  type Presenter,
} from '../src/presentation/index.ts'
import { installGeometricWebglDefaults } from '../src/presentation/defaults-webgl.ts'

function stubPresenter(tag: string): Presenter & { readonly tag: string } {
  return {
    tag,
    paint() {
      /* stub */
    },
  }
}

describe('PresentationRegistry kind-primary', () => {
  it('registerByKind wins for both 2d and 3d resolve', () => {
    const registry = new PresentationRegistry()
    const vehicle = stubPresenter('vehicle')
    registry.setDefault('2d', 'node', stubPresenter('d2'))
    registry.setDefault('3d', 'node', stubPresenter('d3'))
    registry.registerByKind('vehicle', vehicle)

    expect(registry.resolve('2d', 'vehicle', 'node')).toBe(vehicle)
    expect(registry.resolve('3d', 'vehicle', 'node')).toBe(vehicle)
  })

  it('setDefaultByKind is used when no override exists', () => {
    const registry = new PresentationRegistry()
    const webglNode = stubPresenter('webgl-node')
    registry.setDefaultByKind('node', webglNode)
    registry.setDefault('2d', 'node', stubPresenter('c2d'))

    expect(registry.resolve('2d', 'cabinet', 'node')).toBe(webglNode)
    expect(registry.resolve('3d', undefined, 'node')).toBe(webglNode)
  })

  it('unregisterByKind restores kind default', () => {
    const registry = new PresentationRegistry()
    const webglNode = stubPresenter('webgl-node')
    const vehicle = stubPresenter('vehicle')
    registry.setDefaultByKind('node', webglNode)
    registry.registerByKind('vehicle', vehicle)
    registry.unregisterByKind('vehicle')
    expect(registry.resolve('3d', 'vehicle', 'node')).toBe(webglNode)
  })

  it('installGeometricWebglDefaults covers node/edge/group', () => {
    const registry = new PresentationRegistry()
    installGeometricWebglDefaults(registry)
    for (const base of ['node', 'edge', 'group'] as const) {
      expect(typeof registry.resolve('2d', undefined, base).paint).toBe(
        'function',
      )
      expect(typeof registry.resolve('3d', 'x', base).paint).toBe('function')
    }
  })
})
