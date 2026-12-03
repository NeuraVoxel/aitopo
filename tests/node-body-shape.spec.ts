/**
 * Node body silhouettes: circle (tool / data.shape) and diamond (decision / data.shape).
 */
import { describe, expect, it } from 'vitest'
import { GraphScene } from '../src/model/scene.ts'
import { ViewSet } from '../src/ui/view-set.ts'

function paintFlags(opts: {
  type: string
  shape?: string
}): { circular: boolean; diamond: boolean } {
  const scene = new GraphScene()
  scene.load({
    version: 1,
    nodes: [{
      id: 'n',
      type: opts.type,
      label: 'N',
      x: 0,
      y: 0,
      w: 120,
      h: 56,
      ...(opts.shape !== undefined ? { data: { shape: opts.shape } } : {}),
    }],
    edges: [],
  })
  const views = new ViewSet()
  views.rebuild(scene)
  views.validateDirty(scene)
  const paint = views.getNode('n')!.toPaintView(false, false)
  return { circular: paint.circular, diamond: paint.diamond }
}

describe('node body shape', () => {
  it('defaults to rectangle for ordinary component nodes', () => {
    expect(paintFlags({ type: 'component' })).toEqual({ circular: false, diamond: false })
  })

  it('paints decision nodes as diamonds', () => {
    expect(paintFlags({ type: 'decision' })).toEqual({ circular: false, diamond: true })
  })

  it('paints tool nodes as circles', () => {
    expect(paintFlags({ type: 'tool' })).toEqual({ circular: true, diamond: false })
  })

  it('honors data.shape over type defaults', () => {
    expect(paintFlags({ type: 'component', shape: 'diamond' })).toEqual({
      circular: false,
      diamond: true,
    })
    expect(paintFlags({ type: 'decision', shape: 'circle' })).toEqual({
      circular: true,
      diamond: false,
    })
    expect(paintFlags({ type: 'tool', shape: 'diamond' })).toEqual({
      circular: false,
      diamond: true,
    })
  })
})
