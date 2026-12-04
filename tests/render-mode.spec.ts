// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest'
import { Network } from '../src/network/index.ts'
import type { Presenter, Renderer } from '../src/index.ts'

function stubPresenter(tag: string): Presenter & { readonly tag: string } {
  return {
    tag,
    paint() {
      /* stub */
    },
  }
}

function stubWebGLRenderer(
  hitId: string | null = null,
): Renderer & {
  disposed: boolean
  hitTestScreen3d: (sx: number, sy: number) => { id: string; kind: string } | null
} {
  const renderer = {
    disposed: false,
    beginFrame() { /* stub */ },
    drawGroup() { /* stub */ },
    drawEdge() { /* stub */ },
    drawPath() { /* stub */ },
    drawShapeNode() { /* stub */ },
    drawNode() { /* stub */ },
    endFrame() { /* stub */ },
    drawSelectionOverlay() { /* stub */ },
    drawHoverOverlay() { /* stub */ },
    drawMarquee() { /* stub */ },
    drawEdgeRubberBand() { /* stub */ },
    drawLazyMoveGhost() { /* stub */ },
    drawResizeHandle() { /* stub */ },
    drawEdgeBendHandle() { /* stub */ },
    hitTestScreen3d(_sx: number, _sy: number) {
      return hitId === null ? null : { id: hitId, kind: 'node' }
    },
    dispose() {
      renderer.disposed = true
    },
  }
  return renderer
}

describe('Network render mode + PresentationRegistry', () => {
  it('defaults to render mode 2d', () => {
    const network = new Network({ defaultInteractions: false })
    expect(network.getRenderMode()).toBe('2d')
  })

  it('exposes a registry that resolves a registered 2d override', () => {
    const network = new Network({ defaultInteractions: false })
    const registry = network.getPresentationRegistry()
    const vehicle = stubPresenter('vehicle')
    registry.register('2d', 'vehicle', vehicle)

    expect(registry.resolve('2d', 'vehicle', 'node')).toBe(vehicle)
  })

  it('installs 2d and 3d geometric defaults for node, edge, and group', () => {
    const network = new Network({ defaultInteractions: false })
    const registry = network.getPresentationRegistry()

    for (const mode of ['2d', '3d'] as const) {
      const node = registry.resolve(mode, undefined, 'node')
      const edge = registry.resolve(mode, undefined, 'edge')
      const group = registry.resolve(mode, undefined, 'group')
      expect(typeof node.paint).toBe('function')
      expect(typeof edge.paint).toBe('function')
      expect(typeof group.paint).toBe('function')
    }
  })

  it('setRenderMode(2d) succeeds (no-op when already 2d)', () => {
    const network = new Network({ defaultInteractions: false })
    expect(() => {
      network.setRenderMode('2d')
    }).not.toThrow()
    expect(network.getRenderMode()).toBe('2d')
  })

  it('setRenderMode(3d) throws without createWebGLRenderer', () => {
    const network = new Network({ defaultInteractions: false })
    expect(() => {
      network.setRenderMode('3d')
    }).toThrow(/3d backend/i)
    expect(network.getRenderMode()).toBe('2d')
  })

  it('setRenderMode(3d) succeeds with injected createWebGLRenderer before mount', () => {
    const createWebGLRenderer = vi.fn(() => stubWebGLRenderer())
    const network = new Network({
      defaultInteractions: false,
      createWebGLRenderer,
    })
    network.setRenderMode('3d')
    expect(network.getRenderMode()).toBe('3d')
    // Factory runs on mount / rebuild, not before canvases exist.
    expect(createWebGLRenderer).not.toHaveBeenCalled()
  })

  it('createWebGLRuntime: setRenderMode only switches projection (no Canvas2D)', async () => {
    const THREE = await import('three')
    const { createWebGLRuntime: createRuntime } = await import(
      '../src/render/webgl/runtime/create-webgl-runtime.ts'
    )
    const parent = document.createElement('div')
    Object.defineProperty(parent, 'clientWidth', { value: 200 })
    Object.defineProperty(parent, 'clientHeight', { value: 150 })
    document.body.appendChild(parent)

    const createRenderer = vi.fn(() => stubWebGLRenderer())
    const createWebGLRuntime = vi.fn(
      (canvases: {
        readonly root: HTMLCanvasElement
        readonly overlay: HTMLCanvasElement
        readonly debugPaintRects: boolean
      }) =>
        createRuntime({
          canvas: canvases.root,
          three: THREE,
          stubHitId: null,
        }),
    )

    const network = new Network({
      defaultInteractions: false,
      createRenderer,
      createWebGLRuntime,
      viewStatsVisible: false,
    })
    network.mount(parent)
    expect(createWebGLRuntime).toHaveBeenCalledTimes(1)
    expect(createRenderer).not.toHaveBeenCalled()
    expect(network.getWebGLRuntime()?.getProjection()).toBe('ortho')

    network.setRenderMode('3d')
    expect(network.getRenderMode()).toBe('3d')
    expect(network.getWebGLRuntime()?.getProjection()).toBe('perspective')
    expect(createRenderer).not.toHaveBeenCalled()
    expect(createWebGLRuntime).toHaveBeenCalledTimes(1)

    network.setRenderMode('2d')
    expect(network.getRenderMode()).toBe('2d')
    expect(network.getWebGLRuntime()?.getProjection()).toBe('ortho')
    expect(createRenderer).not.toHaveBeenCalled()

    network.destroy()
    parent.remove()
  })

  it('setRenderMode round-trips 2d → 3d → 2d after mount with injected factory', () => {
    const parent = document.createElement('div')
    Object.defineProperty(parent, 'clientWidth', { value: 200 })
    Object.defineProperty(parent, 'clientHeight', { value: 150 })
    document.body.appendChild(parent)

    const canvas2d = stubWebGLRenderer()
    const webgl = stubWebGLRenderer()
    const createRenderer = vi.fn(() => canvas2d)
    const createWebGLRenderer = vi.fn(() => webgl)
    const network = new Network({
      defaultInteractions: false,
      createRenderer,
      createWebGLRenderer,
      viewStatsVisible: false,
    })
    network.mount(parent)
    network.load({
      version: 1,
      nodes: [{ id: 'n1', type: 'node', label: '', x: 0, y: 0, w: 40, h: 40 }],
      edges: [],
    })
    expect(createRenderer).toHaveBeenCalled()
    const rootAfter2d = network.getHitElement()

    network.setRenderMode('3d')
    expect(network.getRenderMode()).toBe('3d')
    expect(createWebGLRenderer).toHaveBeenCalledTimes(1)
    expect(canvas2d.disposed).toBe(true)
    // Fresh canvas — browsers forbid WebGL on a canvas that already has 2D.
    expect(network.getHitElement()).not.toBe(rootAfter2d)
    expect(createWebGLRenderer.mock.calls[0]![0].root).toBe(network.getHitElement())

    network.setRenderMode('2d')
    expect(network.getRenderMode()).toBe('2d')
    expect(webgl.disposed).toBe(true)
    expect(createRenderer.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(network.getHitElement()).not.toBe(createWebGLRenderer.mock.calls[0]![0].root)

    network.destroy()
    parent.remove()
  })
})
