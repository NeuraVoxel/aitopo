import { describe, expect, it, vi } from 'vitest'
import {
  PresentationRegistry,
  presenterKeyForEdge,
  presenterKeyForGroup,
  presenterKeyForNode,
  type Presenter,
} from '../src/presentation/index.ts'

function stubPresenter(tag: string): Presenter & { readonly tag: string } {
  return {
    tag,
    paint() {
      /* stub */
    },
  }
}

describe('PresentationRegistry', () => {
  it('register override wins over setDefault for the same mode', () => {
    const registry = new PresentationRegistry()
    const defaultNode = stubPresenter('default-node')
    const vehicle = stubPresenter('vehicle')
    registry.setDefault('3d', 'node', defaultNode)
    registry.register('3d', 'vehicle', vehicle)

    expect(registry.resolve('3d', 'vehicle', 'node')).toBe(vehicle)
  })

  it('returns the baseKind default when no override is registered', () => {
    const registry = new PresentationRegistry()
    const defaultNode = stubPresenter('default-node')
    registry.setDefault('3d', 'node', defaultNode)

    expect(registry.resolve('3d', 'unknown-kind', 'node')).toBe(defaultNode)
    expect(registry.resolve('3d', undefined, 'node')).toBe(defaultNode)
  })

  it('returns placeholder and calls onMissing once when neither override nor default exists', () => {
    const onMissing = vi.fn()
    const registry = new PresentationRegistry({ onMissing })

    const presenter = registry.resolve('2d', 'ghost', 'node')

    expect(onMissing).toHaveBeenCalledTimes(1)
    expect(onMissing).toHaveBeenCalledWith({
      mode: '2d',
      kind: 'ghost',
      baseKind: 'node',
    })
    expect(typeof presenter.paint).toBe('function')
    presenter.paint(null, null, null)
  })

  it('unregister removes the override so the default returns again', () => {
    const registry = new PresentationRegistry()
    const defaultNode = stubPresenter('default-node')
    const vehicle = stubPresenter('vehicle')
    registry.setDefault('3d', 'node', defaultNode)
    registry.register('3d', 'vehicle', vehicle)

    expect(registry.resolve('3d', 'vehicle', 'node')).toBe(vehicle)
    registry.unregister('3d', 'vehicle')
    expect(registry.resolve('3d', 'vehicle', 'node')).toBe(defaultNode)
  })
})

describe('presenterKey helpers', () => {
  it('uses node.type', () => {
    expect(presenterKeyForNode({ type: 'vehicle' })).toBe('vehicle')
  })

  it('uses edge.kind or falls back to "edge"', () => {
    expect(presenterKeyForEdge({ kind: 'lane' })).toBe('lane')
    expect(presenterKeyForEdge({})).toBe('edge')
    expect(presenterKeyForEdge({ kind: undefined })).toBe('edge')
  })

  it('uses group.kind or falls back to "group"', () => {
    expect(presenterKeyForGroup({ kind: 'fleet' })).toBe('fleet')
    expect(presenterKeyForGroup({})).toBe('group')
    expect(presenterKeyForGroup({ kind: undefined })).toBe('group')
  })
})
