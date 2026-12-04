import { describe, expect, it } from 'vitest'
import {
  applyPatch,
  graphPatchSchema,
  invertPatch,
  parseDocument,
} from '../src/protocol/index.ts'

describe('GraphPose / GraphSize3 / GraphCamera3 protocol', () => {
  it('accepts a node with pose and size3', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Car',
        x: 10,
        y: 20,
        pose: { x: 10, y: 20, z: 1.5, yaw: 90 },
        size3: { w: 40, h: 30, d: 50 },
      }],
      edges: [],
    })
    expect(doc.nodes[0]!.pose).toEqual({ x: 10, y: 20, z: 1.5, yaw: 90 })
    expect(doc.nodes[0]!.size3).toEqual({ w: 40, h: 30, d: 50 })
  })

  it('omitted pose and size3 leave the node without them (2D-only)', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Flat',
        x: 1,
        y: 2,
        w: 50,
        h: 50,
      }],
      edges: [],
    })
    expect(doc.nodes[0]!.pose).toBeUndefined()
    expect(doc.nodes[0]!.size3).toBeUndefined()
  })

  it('rejects non-finite pose components', () => {
    expect(() => parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Bad',
        pose: { x: Number.NaN, y: 0, z: 0 },
      }],
      edges: [],
    })).toThrow(/GraphDocument parse failed/)

    expect(() => parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Bad',
        pose: { x: 0, y: Number.POSITIVE_INFINITY, z: 0 },
      }],
      edges: [],
    })).toThrow(/GraphDocument parse failed/)

    expect(() => parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Bad',
        pose: { x: 0, y: 0, z: Number.NEGATIVE_INFINITY },
      }],
      edges: [],
    })).toThrow(/GraphDocument parse failed/)
  })

  it('rejects non-finite size3 components', () => {
    expect(() => parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Bad',
        size3: { w: Number.NaN, h: 1, d: 1 },
      }],
      edges: [],
    })).toThrow(/GraphDocument parse failed/)
  })

  it('rejects size3 with zero or negative extents', () => {
    expect(() => parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Bad',
        size3: { w: 10, h: 10, d: 0 },
      }],
      edges: [],
    })).toThrow(/GraphDocument parse failed/)

    expect(() => parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Bad',
        size3: { w: 10, h: -1, d: 10 },
      }],
      edges: [],
    })).toThrow(/GraphDocument parse failed/)
  })

  it('rejects camera3 with non-finite position or zero fov', () => {
    expect(() => parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      camera3: {
        position: { x: Number.NaN, y: 0, z: 0 },
        target: { x: 0, y: 0, z: 0 },
      },
    })).toThrow(/GraphDocument parse failed/)

    expect(() => parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      camera3: {
        position: { x: 0, y: 0, z: 0 },
        target: { x: 0, y: 0, z: 0 },
        fov: 0,
      },
    })).toThrow(/GraphDocument parse failed/)
  })

  it('accepts optional document camera3', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      camera3: {
        position: { x: 0, y: 100, z: 200 },
        target: { x: 0, y: 0, z: 0 },
        up: { x: 0, y: 1, z: 0 },
        fov: 50,
      },
    })
    expect(doc.camera3).toEqual({
      position: { x: 0, y: 100, z: 200 },
      target: { x: 0, y: 0, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      fov: 50,
    })
  })

  it('omitted camera3 is undefined', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
    })
    expect(doc.camera3).toBeUndefined()
  })

  it('accepts GraphGroup with optional kind, pose, and size3', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      groups: [{
        id: 'g1',
        label: 'Zone',
        kind: 'container',
        memberIds: [],
        pose: { x: 5, y: 6, z: 0 },
        size3: { w: 100, h: 80, d: 20 },
      }],
    })
    expect(doc.groups![0]!.kind).toBe('container')
    expect(doc.groups![0]!.pose).toEqual({ x: 5, y: 6, z: 0 })
    expect(doc.groups![0]!.size3).toEqual({ w: 100, h: 80, d: 20 })
  })

  it('omitted GraphGroup.kind is undefined', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      groups: [{ id: 'g1', label: 'G', memberIds: [] }],
    })
    expect(doc.groups![0]!.kind).toBeUndefined()
  })

  it('updateNode / updateGroup patch schemas accept pose and size3', () => {
    const nodePatch = graphPatchSchema.safeParse({
      ops: [{
        op: 'updateNode',
        id: 'n1',
        patch: {
          pose: { x: 1, y: 2, z: 3, pitch: 10 },
          size3: { w: 10, h: 20, d: 30 },
        },
      }],
    })
    expect(nodePatch.success).toBe(true)
    if (nodePatch.success) {
      const op = nodePatch.data.ops[0]!
      expect(op.op).toBe('updateNode')
      expect(op.patch.pose).toEqual({ x: 1, y: 2, z: 3, pitch: 10 })
      expect(op.patch.size3).toEqual({ w: 10, h: 20, d: 30 })
    }

    const groupPatch = graphPatchSchema.safeParse({
      ops: [{
        op: 'updateGroup',
        id: 'g1',
        patch: {
          kind: 'band',
          pose: { x: 0, y: 0, z: 1 },
          size3: { w: 5, h: 5, d: 5 },
        },
      }],
    })
    expect(groupPatch.success).toBe(true)
    if (groupPatch.success) {
      const op = groupPatch.data.ops[0]!
      expect(op.op).toBe('updateGroup')
      expect(op.patch.kind).toBe('band')
      expect(op.patch.pose).toEqual({ x: 0, y: 0, z: 1 })
      expect(op.patch.size3).toEqual({ w: 5, h: 5, d: 5 })
    }
  })

  it('updateNode patch rejects non-finite pose', () => {
    const bad = graphPatchSchema.safeParse({
      ops: [{
        op: 'updateNode',
        id: 'n1',
        patch: { pose: { x: Number.NaN, y: 0, z: 0 } },
      }],
    })
    expect(bad.success).toBe(false)
  })
})

describe('applyPatch pose / x-y mirror', () => {
  it('updateNode with pose mirrors pose.x/y into planar x/y', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{ id: 'n1', type: 'unit', label: 'Car', x: 0, y: 0 }],
      edges: [],
    })
    const next = applyPatch(doc, {
      ops: [{
        op: 'updateNode',
        id: 'n1',
        patch: { pose: { x: 10, y: 20, z: 0 } },
      }],
    })
    expect(next.nodes[0]!.pose).toEqual({ x: 10, y: 20, z: 0 })
    expect(next.nodes[0]!.x).toBe(10)
    expect(next.nodes[0]!.y).toBe(20)
  })

  it('updateNode x/y when pose exists updates pose.x/y and keeps z/yaw', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Car',
        x: 1,
        y: 2,
        pose: { x: 1, y: 2, z: 3.5, yaw: 45, pitch: 10, roll: 5 },
      }],
      edges: [],
    })
    const next = applyPatch(doc, {
      ops: [{ op: 'updateNode', id: 'n1', patch: { x: 100, y: 200 } }],
    })
    expect(next.nodes[0]!.x).toBe(100)
    expect(next.nodes[0]!.y).toBe(200)
    expect(next.nodes[0]!.pose).toEqual({
      x: 100,
      y: 200,
      z: 3.5,
      yaw: 45,
      pitch: 10,
      roll: 5,
    })
  })

  it('updateNode x alone when pose exists updates only pose.x', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Car',
        x: 1,
        y: 2,
        pose: { x: 1, y: 2, z: 9 },
      }],
      edges: [],
    })
    const next = applyPatch(doc, {
      ops: [{ op: 'updateNode', id: 'n1', patch: { x: 50 } }],
    })
    expect(next.nodes[0]!.x).toBe(50)
    expect(next.nodes[0]!.y).toBe(2)
    expect(next.nodes[0]!.pose).toEqual({ x: 50, y: 2, z: 9 })
  })

  it('updateNode with inconsistent pose and x/y lets pose win', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{ id: 'n1', type: 'unit', label: 'Car', x: 0, y: 0 }],
      edges: [],
    })
    const next = applyPatch(doc, {
      ops: [{
        op: 'updateNode',
        id: 'n1',
        patch: {
          x: 999,
          y: 888,
          pose: { x: 10, y: 20, z: 1 },
        },
      }],
    })
    expect(next.nodes[0]!.pose).toEqual({ x: 10, y: 20, z: 1 })
    expect(next.nodes[0]!.x).toBe(10)
    expect(next.nodes[0]!.y).toBe(20)
  })

  it('updateNode retains size3 and does not invent pose from x/y alone', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Car',
        x: 1,
        y: 2,
        size3: { w: 4, h: 5, d: 6 },
      }],
      edges: [],
    })
    const next = applyPatch(doc, {
      ops: [{
        op: 'updateNode',
        id: 'n1',
        patch: { x: 7, y: 8, size3: { w: 10, h: 11, d: 12 } },
      }],
    })
    expect(next.nodes[0]!.pose).toBeUndefined()
    expect(next.nodes[0]!.x).toBe(7)
    expect(next.nodes[0]!.y).toBe(8)
    expect(next.nodes[0]!.size3).toEqual({ w: 10, h: 11, d: 12 })
  })

  it('updateGroup mirrors pose ↔ x/y the same way as nodes', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      groups: [{
        id: 'g1',
        label: 'Zone',
        kind: 'container',
        memberIds: [],
        x: 5,
        y: 6,
        pose: { x: 5, y: 6, z: 0, yaw: 15 },
      }],
    })

    const fromPose = applyPatch(doc, {
      ops: [{
        op: 'updateGroup',
        id: 'g1',
        patch: { pose: { x: 30, y: 40, z: 2 } },
      }],
    })
    expect(fromPose.groups![0]!.pose).toEqual({ x: 30, y: 40, z: 2 })
    expect(fromPose.groups![0]!.x).toBe(30)
    expect(fromPose.groups![0]!.y).toBe(40)
    expect(fromPose.groups![0]!.kind).toBe('container')

    const fromXY = applyPatch(doc, {
      ops: [{ op: 'updateGroup', id: 'g1', patch: { x: 70, y: 80 } }],
    })
    expect(fromXY.groups![0]!.x).toBe(70)
    expect(fromXY.groups![0]!.y).toBe(80)
    expect(fromXY.groups![0]!.pose).toEqual({ x: 70, y: 80, z: 0, yaw: 15 })

    const inconsistent = applyPatch(doc, {
      ops: [{
        op: 'updateGroup',
        id: 'g1',
        patch: { x: 1, y: 2, pose: { x: 9, y: 8, z: 7 }, kind: 'band' },
      }],
    })
    expect(inconsistent.groups![0]!.x).toBe(9)
    expect(inconsistent.groups![0]!.y).toBe(8)
    expect(inconsistent.groups![0]!.pose).toEqual({ x: 9, y: 8, z: 7 })
    expect(inconsistent.groups![0]!.kind).toBe('band')
  })

  it('invertPatch round-trips pose and x/y for updateNode', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Car',
        x: 1,
        y: 2,
        pose: { x: 1, y: 2, z: 3, yaw: 90 },
        size3: { w: 4, h: 5, d: 6 },
      }],
      edges: [],
    })

    const poseForward = {
      ops: [{
        op: 'updateNode' as const,
        id: 'n1',
        patch: { pose: { x: 10, y: 20, z: 0, pitch: 5 } },
      }],
    }
    const afterPose = applyPatch(doc, poseForward)
    const poseInverse = invertPatch(doc, poseForward)
    const restoredPose = applyPatch(afterPose, { ops: poseInverse })
    expect(restoredPose.nodes[0]!.x).toBe(1)
    expect(restoredPose.nodes[0]!.y).toBe(2)
    expect(restoredPose.nodes[0]!.pose).toEqual({ x: 1, y: 2, z: 3, yaw: 90 })
    expect(restoredPose.nodes[0]!.size3).toEqual({ w: 4, h: 5, d: 6 })

    const xyForward = {
      ops: [{ op: 'updateNode' as const, id: 'n1', patch: { x: 100, y: 200 } }],
    }
    const afterXY = applyPatch(doc, xyForward)
    const xyInverse = invertPatch(doc, xyForward)
    const restoredXY = applyPatch(afterXY, { ops: xyInverse })
    expect(restoredXY.nodes[0]!.x).toBe(1)
    expect(restoredXY.nodes[0]!.y).toBe(2)
    expect(restoredXY.nodes[0]!.pose).toEqual({ x: 1, y: 2, z: 3, yaw: 90 })
  })

  it('invertPatch round-trips pose and x/y for updateGroup', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      groups: [{
        id: 'g1',
        label: 'Zone',
        kind: 'container',
        memberIds: [],
        x: 5,
        y: 6,
        pose: { x: 5, y: 6, z: 1 },
        size3: { w: 10, h: 20, d: 30 },
      }],
    })
    const forward = {
      ops: [{
        op: 'updateGroup' as const,
        id: 'g1',
        patch: {
          pose: { x: 50, y: 60, z: 2 },
          size3: { w: 1, h: 2, d: 3 },
          kind: 'band',
        },
      }],
    }
    const after = applyPatch(doc, forward)
    const inverse = invertPatch(doc, forward)
    const restored = applyPatch(after, { ops: inverse })
    expect(restored.groups![0]!.x).toBe(5)
    expect(restored.groups![0]!.y).toBe(6)
    expect(restored.groups![0]!.pose).toEqual({ x: 5, y: 6, z: 1 })
    expect(restored.groups![0]!.size3).toEqual({ w: 10, h: 20, d: 30 })
    expect(restored.groups![0]!.kind).toBe('container')
  })

  it('invertPatch clears newly introduced pose/size3 on updateNode', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [{ id: 'n1', type: 'unit', label: 'Flat', x: 1, y: 2 }],
      edges: [],
    })
    const forward = {
      ops: [{
        op: 'updateNode' as const,
        id: 'n1',
        patch: {
          pose: { x: 10, y: 20, z: 3 },
          size3: { w: 4, h: 5, d: 6 },
        },
      }],
    }
    const after = applyPatch(doc, forward)
    expect(after.nodes[0]!.pose).toEqual({ x: 10, y: 20, z: 3 })
    expect(after.nodes[0]!.size3).toEqual({ w: 4, h: 5, d: 6 })
    expect(after.nodes[0]!.x).toBe(10)
    expect(after.nodes[0]!.y).toBe(20)

    const inverse = invertPatch(doc, forward)
    expect(inverse).toEqual([{
      op: 'updateNode',
      id: 'n1',
      patch: { pose: null, size3: null, x: 1, y: 2 },
    }])

    const restored = applyPatch(after, { ops: inverse })
    expect(restored.nodes[0]!.pose).toBeUndefined()
    expect(restored.nodes[0]!.size3).toBeUndefined()
    expect(restored.nodes[0]!.x).toBe(1)
    expect(restored.nodes[0]!.y).toBe(2)
  })

  it('invertPatch clears newly introduced pose/size3 on updateGroup', () => {
    const doc = parseDocument({
      version: 1,
      nodes: [],
      edges: [],
      groups: [{
        id: 'g1',
        label: 'Zone',
        memberIds: [],
        x: 5,
        y: 6,
      }],
    })
    const forward = {
      ops: [{
        op: 'updateGroup' as const,
        id: 'g1',
        patch: {
          pose: { x: 50, y: 60, z: 2 },
          size3: { w: 1, h: 2, d: 3 },
        },
      }],
    }
    const after = applyPatch(doc, forward)
    expect(after.groups![0]!.pose).toEqual({ x: 50, y: 60, z: 2 })
    expect(after.groups![0]!.size3).toEqual({ w: 1, h: 2, d: 3 })
    expect(after.groups![0]!.x).toBe(50)
    expect(after.groups![0]!.y).toBe(60)

    const inverse = invertPatch(doc, forward)
    expect(inverse).toEqual([{
      op: 'updateGroup',
      id: 'g1',
      patch: { pose: null, size3: null, x: 5, y: 6 },
    }])

    const restored = applyPatch(after, { ops: inverse })
    expect(restored.groups![0]!.pose).toBeUndefined()
    expect(restored.groups![0]!.size3).toBeUndefined()
    expect(restored.groups![0]!.x).toBe(5)
    expect(restored.groups![0]!.y).toBe(6)
  })

  it('updateNode / updateGroup accept pose: null and size3: null to clear', () => {
    const withPose = parseDocument({
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'unit',
        label: 'Car',
        x: 10,
        y: 20,
        pose: { x: 10, y: 20, z: 1 },
        size3: { w: 4, h: 5, d: 6 },
      }],
      edges: [],
      groups: [{
        id: 'g1',
        label: 'Zone',
        memberIds: [],
        x: 1,
        y: 2,
        pose: { x: 1, y: 2, z: 0 },
        size3: { w: 10, h: 20, d: 30 },
      }],
    })

    const clearedNode = applyPatch(withPose, {
      ops: [{ op: 'updateNode', id: 'n1', patch: { pose: null, size3: null } }],
    })
    expect(clearedNode.nodes[0]!.pose).toBeUndefined()
    expect(clearedNode.nodes[0]!.size3).toBeUndefined()
    expect(clearedNode.nodes[0]!.x).toBe(10)
    expect(clearedNode.nodes[0]!.y).toBe(20)

    const clearedGroup = applyPatch(withPose, {
      ops: [{ op: 'updateGroup', id: 'g1', patch: { pose: null, size3: null } }],
    })
    expect(clearedGroup.groups![0]!.pose).toBeUndefined()
    expect(clearedGroup.groups![0]!.size3).toBeUndefined()
    expect(clearedGroup.groups![0]!.x).toBe(1)
    expect(clearedGroup.groups![0]!.y).toBe(2)

    const schemaOk = graphPatchSchema.safeParse({
      ops: [{
        op: 'updateNode',
        id: 'n1',
        patch: { pose: null, size3: null },
      }],
    })
    expect(schemaOk.success).toBe(true)
  })
})
