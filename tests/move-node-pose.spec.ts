import { describe, expect, it } from 'vitest'
import { applyPatch } from '../src/protocol/patch.ts'
import type { GraphDocument } from '../src/protocol/types.ts'

/**
 * Move commits patch `{ x, y }` only; pose sync lives in apply (Task 2).
 * This pins the MoveNode → pose contract without mounting Network.
 */
describe('move commit pose sync', () => {
  it('updateNode x/y on a posed node updates pose.x/y and keeps z/yaw', () => {
    const doc: GraphDocument = {
      version: 1,
      nodes: [{
        id: 'n1',
        type: 'node',
        label: '',
        x: 0,
        y: 0,
        pose: { x: 0, y: 0, z: 12, yaw: 45 },
      }],
      edges: [],
    }
    const next = applyPatch(doc, {
      ops: [{ op: 'updateNode', id: 'n1', patch: { x: 30, y: 40 } }],
    })
    const node = next.nodes[0]!
    expect(node.x).toBe(30)
    expect(node.y).toBe(40)
    expect(node.pose).toEqual({ x: 30, y: 40, z: 12, yaw: 45 })
  })
})
