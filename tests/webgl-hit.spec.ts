// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'
import { Network } from '../src/network/index.ts'
import type { Renderer } from '../src/index.ts'

function stubRenderer(hitId: string | null): Renderer & {
  hitTestScreen3d: (sx: number, sy: number) => { id: string; kind: string } | null
} {
  return {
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
    hitTestScreen3d() {
      return hitId === null ? null : { id: hitId, kind: 'node' }
    },
  }
}

describe('Network 3d hitTestScreen', () => {
  it('returns document id from WebGL hitTestScreen3d', () => {
    const parent = document.createElement('div')
    document.body.appendChild(parent)
    const network = new Network({
      defaultInteractions: false,
      viewStatsVisible: false,
      createRenderer: () => stubRenderer(null),
      createWebGLRenderer: () => stubRenderer('vehicle-1'),
    })
    network.mount(parent)
    network.setRenderMode('3d')
    expect(network.hitTestScreen(10, 10)).toEqual({ id: 'vehicle-1', kind: 'node' })
    network.destroy()
    parent.remove()
  })

  it('returns undefined when raycast misses', () => {
    const parent = document.createElement('div')
    document.body.appendChild(parent)
    const network = new Network({
      defaultInteractions: false,
      viewStatsVisible: false,
      createRenderer: () => stubRenderer(null),
      createWebGLRenderer: () => stubRenderer(null),
    })
    network.mount(parent)
    network.setRenderMode('3d')
    expect(network.hitTestScreen(10, 10)).toBeUndefined()
    network.destroy()
    parent.remove()
  })

  it('fails loud when 3d renderer lacks hitTestScreen3d', () => {
    const parent = document.createElement('div')
    document.body.appendChild(parent)
    const bare = stubRenderer(null) as Renderer
    delete (bare as { hitTestScreen3d?: unknown }).hitTestScreen3d
    const network = new Network({
      defaultInteractions: false,
      viewStatsVisible: false,
      createRenderer: () => stubRenderer(null),
      createWebGLRenderer: () => bare,
    })
    network.mount(parent)
    expect(() => {
      network.setRenderMode('3d')
    }).toThrow(/HitAdapter missing/i)
    expect(network.getRenderMode()).toBe('2d')
    network.destroy()
    parent.remove()
  })
})
