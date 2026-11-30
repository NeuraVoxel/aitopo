/**
 * Edge label path-tangent / fixed-angle rotation (twaver.Link idea).
 */

import { describe, expect, it } from 'vitest'
import { GraphScene } from '../src/model/scene.ts'
import { ViewSet } from '../src/ui/view-set.ts'
import { resolveEdgeLabelAngle } from '../src/ui/attachment/edge-label-attachment.ts'
import { samplePolylineAt } from '../src/ui/attachment/path.ts'

describe('resolveEdgeLabelAngle', () => {
  it('is 0 when not rotatable and angle omitted', () => {
    expect(resolveEdgeLabelAngle({ x: 1, y: 0 }, false, 0, true)).toBe(0)
  })

  it('follows rightward tangent when rotatable', () => {
    expect(resolveEdgeLabelAngle({ x: 1, y: 0 }, true, 0, true)).toBeCloseTo(0)
  })

  it('follows diagonal tangent when rotatable', () => {
    const angle = resolveEdgeLabelAngle({ x: 1, y: 1 }, true, 0, true)
    expect(angle).toBeCloseTo(45)
  })

  it('adds keep-upright 180 on leftward tangent (readable upright ≈ 0)', () => {
    expect(resolveEdgeLabelAngle({ x: -1, y: 0 }, true, 0, true)).toBeCloseTo(0)
  })

  it('skips keep-upright flip when disabled', () => {
    expect(resolveEdgeLabelAngle({ x: -1, y: 0 }, true, 0, false)).toBeCloseTo(180)
    const flipped = resolveEdgeLabelAngle({ x: -1, y: 1 }, true, 0, true)
    const raw = resolveEdgeLabelAngle({ x: -1, y: 1 }, true, 0, false)
    expect(flipped).not.toBeCloseTo(raw)
  })

  it('adds fixed labelAngle on top of tangent', () => {
    expect(resolveEdgeLabelAngle({ x: 1, y: 0 }, true, 15, true)).toBeCloseTo(15)
    expect(resolveEdgeLabelAngle({ x: 1, y: 0 }, false, 15, true)).toBeCloseTo(15)
  })
})

describe('EdgeLabelAttachment rotation', () => {
  function load(style: Record<string, unknown>) {
    const scene = new GraphScene()
    scene.load({
      version: 1,
      nodes: [
        { id: 'a', type: 'agent', label: 'A', x: 0, y: 0, w: 40, h: 40 },
        { id: 'b', type: 'agent', label: 'B', x: 120, y: 120, w: 40, h: 40 },
      ],
      edges: [{
        id: 'e1',
        from: 'a',
        to: 'b',
        label: 'flow',
        label2: 'meta',
        style: {
          route: 'straight',
          labelAt: 0.5,
          label2At: 0.5,
          ...style,
        },
      }],
    })
    const views = new ViewSet()
    views.rebuild(scene)
    views.validateDirty(scene)
    return views.getEdge('e1')!
  }

  it('omits angle on paint ops when rotation fields are omitted', () => {
    const paint = load({}).toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    const label2 = paint.attachments.find(op => op.kind === 'label2')
    expect(label && 'angle' in label ? label.angle : undefined).toBeUndefined()
    expect(label2 && 'angle' in label2 ? label2.angle : undefined).toBeUndefined()
  })

  it('emits tangent angle when labelRotatable is true', () => {
    const view = load({ labelRotatable: true, label2Rotatable: false })
    const paint = view.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    expect(label).toBeDefined()
    if (label === undefined || !('angle' in label)) throw new Error('missing label angle')
    const { tangent } = samplePolylineAt(view.points, 0.5)
    expect(label.angle).toBeCloseTo(resolveEdgeLabelAngle(tangent, true, 0, true))
    expect(label.angle).toBeGreaterThan(40)
    expect(label.angle).toBeLessThan(70)
  })

  it('emits fixed labelAngle without rotatable', () => {
    const paint = load({ labelAngle: 20 }).toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    if (label === undefined || !('angle' in label)) throw new Error('missing label angle')
    expect(label.angle).toBeCloseTo(20)
  })

  it('expands union when label is rotated vs axis-aligned', () => {
    const aligned = load({})
    const rotated = load({ labelRotatable: true, labelAngle: 0 })
    expect(rotated.unionBounds.width * rotated.unionBounds.height)
      .toBeGreaterThanOrEqual(aligned.unionBounds.width * aligned.unionBounds.height * 0.9)
    // Diagonal text box AABB is typically larger than axis-aligned same text.
    const aArea = aligned.unionBounds.width * aligned.unionBounds.height
    const rArea = rotated.unionBounds.width * rotated.unionBounds.height
    expect(rArea).toBeGreaterThanOrEqual(aArea)
  })

  it('hits rotated label via OBB (corner of AABB may miss content)', () => {
    const view = load({ labelRotatable: true })
    const paint = view.toPaintView(false, false)
    const label = paint.attachments.find(op => op.kind === 'label')
    if (label === undefined || !('bounds' in label) || !('angle' in label)) {
      throw new Error('missing label')
    }
    const cx = label.bounds.x + label.bounds.width / 2
    const cy = label.bounds.y + label.bounds.height / 2
    expect(view.hitsAttachment({ x: cx, y: cy })).toBe(true)
  })
})
