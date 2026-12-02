/**
 * Edge label offset sides: pathLeft default, aboveOrRight / belowOrLeft for skill H/V rules.
 */

import { describe, expect, it } from 'vitest'
import { placeAlongPath } from '../src/ui/attachment/path.ts'
import { GraphScene } from '../src/model/scene.ts'
import { ViewSet } from '../src/ui/view-set.ts'

describe('placeAlongPath labelSide', () => {
  const horizontal = [
    { x: 0, y: 100 },
    { x: 200, y: 100 },
  ]
  const vertical = [
    { x: 50, y: 0 },
    { x: 50, y: 200 },
  ]

  it('defaults to pathLeft (below a left-to-right segment)', () => {
    const box = placeAlongPath(horizontal, 0.5, 20, 10)
    expect(box.y + box.height / 2).toBeGreaterThan(100)
  })

  it('places aboveOrRight above a horizontal segment', () => {
    const box = placeAlongPath(horizontal, 0.5, 20, 10, 8, 'aboveOrRight')
    expect(box.y + box.height / 2).toBeLessThan(100)
    expect(box.x + box.width / 2).toBeCloseTo(100)
  })

  it('places aboveOrRight to the right of a vertical segment', () => {
    const box = placeAlongPath(vertical, 0.5, 20, 10, 8, 'aboveOrRight')
    expect(box.x + box.width / 2).toBeGreaterThan(50)
    expect(box.y + box.height / 2).toBeCloseTo(100)
  })

  it('places belowOrLeft below a horizontal segment', () => {
    const box = placeAlongPath(horizontal, 0.5, 20, 10, 8, 'belowOrLeft')
    expect(box.y + box.height / 2).toBeGreaterThan(100)
    expect(box.x + box.width / 2).toBeCloseTo(100)
  })

  it('places belowOrLeft to the left of a vertical segment', () => {
    const box = placeAlongPath(vertical, 0.5, 20, 10, 8, 'belowOrLeft')
    expect(box.x + box.width / 2).toBeLessThan(50)
    expect(box.y + box.height / 2).toBeCloseTo(100)
  })

  it('belowOrLeft mirrors aboveOrRight across the stroke', () => {
    const above = placeAlongPath(horizontal, 0.5, 20, 10, 8, 'aboveOrRight')
    const below = placeAlongPath(horizontal, 0.5, 20, 10, 8, 'belowOrLeft')
    const midY = 100
    expect(above.y + above.height / 2).toBeCloseTo(midY - (below.y + below.height / 2 - midY))
  })

  it('pathRight mirrors pathLeft across the stroke', () => {
    const left = placeAlongPath(horizontal, 0.5, 20, 10, 8, 'pathLeft')
    const right = placeAlongPath(horizontal, 0.5, 20, 10, 8, 'pathRight')
    expect(left.y + left.height / 2).toBeGreaterThan(100)
    expect(right.y + right.height / 2).toBeLessThan(100)
  })
})

describe('EdgeLabelAttachment labelSide', () => {
  it('honors style.labelSide aboveOrRight on a horizontal edge', () => {
    const scene = new GraphScene()
    scene.load({
      version: 1,
      nodes: [
        { id: 'a', type: 'agent', label: 'A', x: 0, y: 0, w: 50, h: 50 },
        { id: 'b', type: 'agent', label: 'B', x: 200, y: 0, w: 50, h: 50 },
      ],
      edges: [{
        id: 'e1',
        from: 'a',
        to: 'b',
        label: 'flow',
        style: { labelSide: 'aboveOrRight' },
      }],
    })
    const views = new ViewSet()
    views.rebuild(scene)
    views.validateDirty(scene)
    const paint = views.getEdge('e1')!.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    expect(label).toBeDefined()
    if (label === undefined || !('bounds' in label)) throw new Error('missing label')
    const pathY = views.getEdge('e1')!.points[0]!.y
    expect(label.bounds.y + label.bounds.height / 2).toBeLessThan(pathY)
  })

  it('defaults label pathLeft and label2 pathRight on opposite sides', () => {
    const scene = new GraphScene()
    scene.load({
      version: 1,
      nodes: [
        { id: 'a', type: 'agent', label: 'A', x: 0, y: 0, w: 50, h: 50 },
        { id: 'b', type: 'agent', label: 'B', x: 200, y: 0, w: 50, h: 50 },
      ],
      edges: [{
        id: 'e1',
        from: 'a',
        to: 'b',
        label: 'primary',
        label2: 'secondary',
        style: { labelAt: 0.5, label2At: 0.5 },
      }],
    })
    const views = new ViewSet()
    views.rebuild(scene)
    views.validateDirty(scene)
    const paint = views.getEdge('e1')!.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    const label2 = paint.attachments.find(op => op.kind === 'label2')
    if (label === undefined || !('bounds' in label)) throw new Error('missing label')
    if (label2 === undefined || !('bounds' in label2)) throw new Error('missing label2')
    const pathY = views.getEdge('e1')!.points[0]!.y
    // L→R: pathLeft below, pathRight above (twaver label bottom / label2 top).
    expect(label.bounds.y + label.bounds.height / 2).toBeGreaterThan(pathY)
    expect(label2.bounds.y + label2.bounds.height / 2).toBeLessThan(pathY)
  })

  it('honors aboveOrRight + belowOrLeft as screen-space opposite sides', () => {
    const scene = new GraphScene()
    scene.load({
      version: 1,
      nodes: [
        { id: 'a', type: 'agent', label: 'A', x: 0, y: 0, w: 50, h: 50 },
        { id: 'b', type: 'agent', label: 'B', x: 200, y: 0, w: 50, h: 50 },
      ],
      edges: [{
        id: 'e1',
        from: 'a',
        to: 'b',
        label: 'primary',
        label2: 'secondary',
        style: {
          labelAt: 0.5,
          label2At: 0.5,
          labelSide: 'aboveOrRight',
          label2Side: 'belowOrLeft',
        },
      }],
    })
    const views = new ViewSet()
    views.rebuild(scene)
    views.validateDirty(scene)
    const paint = views.getEdge('e1')!.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    const label2 = paint.attachments.find(op => op.kind === 'label2')
    if (label === undefined || !('bounds' in label)) throw new Error('missing label')
    if (label2 === undefined || !('bounds' in label2)) throw new Error('missing label2')
    const pathY = views.getEdge('e1')!.points[0]!.y
    expect(label.bounds.y + label.bounds.height / 2).toBeLessThan(pathY)
    expect(label2.bounds.y + label2.bounds.height / 2).toBeGreaterThan(pathY)
  })

  it('honors independent label2Side and label2Gap', () => {
    const scene = new GraphScene()
    scene.load({
      version: 1,
      nodes: [
        { id: 'a', type: 'agent', label: 'A', x: 0, y: 0, w: 50, h: 50 },
        { id: 'b', type: 'agent', label: 'B', x: 200, y: 0, w: 50, h: 50 },
      ],
      edges: [{
        id: 'e1',
        from: 'a',
        to: 'b',
        label: 'primary',
        label2: 'secondary',
        style: {
          labelAt: 0.5,
          label2At: 0.5,
          labelSide: 'pathLeft',
          label2Side: 'pathLeft',
          labelGap: 8,
          label2Gap: 24,
        },
      }],
    })
    const views = new ViewSet()
    views.rebuild(scene)
    views.validateDirty(scene)
    const paint = views.getEdge('e1')!.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    const label2 = paint.attachments.find(op => op.kind === 'label2')
    if (label === undefined || !('bounds' in label)) throw new Error('missing label')
    if (label2 === undefined || !('bounds' in label2)) throw new Error('missing label2')
    const pathY = views.getEdge('e1')!.points[0]!.y
    const labelCy = label.bounds.y + label.bounds.height / 2
    const label2Cy = label2.bounds.y + label2.bounds.height / 2
    expect(labelCy).toBeGreaterThan(pathY)
    expect(label2Cy).toBeGreaterThan(pathY)
    expect(Math.abs(label2Cy - pathY)).toBeGreaterThan(Math.abs(labelCy - pathY))
  })

  it('applies style.label / label2 offsetY after path placement', () => {
    const scene = new GraphScene()
    scene.load({
      version: 1,
      nodes: [
        { id: 'a', type: 'agent', label: 'A', x: 0, y: 0, w: 50, h: 50 },
        { id: 'b', type: 'agent', label: 'B', x: 200, y: 0, w: 50, h: 50 },
      ],
      edges: [{
        id: 'e1',
        from: 'a',
        to: 'b',
        label: 'primary',
        label2: 'secondary',
        style: {
          labelAt: 0.5,
          label2At: 0.5,
          labelSide: 'pathLeft',
          label2Side: 'pathLeft',
          label: { offsetY: 0 },
          label2: { offsetY: 10 },
        },
      }],
    })
    const views = new ViewSet()
    views.rebuild(scene)
    views.validateDirty(scene)
    const paint = views.getEdge('e1')!.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    const label2 = paint.attachments.find(op => op.kind === 'label2')
    if (label === undefined || !('bounds' in label)) throw new Error('missing label')
    if (label2 === undefined || !('bounds' in label2)) throw new Error('missing label2')
    const labelCy = label.bounds.y + label.bounds.height / 2
    const label2Cy = label2.bounds.y + label2.bounds.height / 2
    expect(label2Cy).toBeCloseTo(labelCy + 10)
  })
})
