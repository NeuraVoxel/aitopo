import { describe, expect, it } from 'vitest'
import { IDENTITY_POSE } from '../src/protocol/index.ts'
import { TransformTree } from '../src/model/transform-tree.ts'
import { identityMat4, mat4Translation } from '../src/model/math.ts'

const I = IDENTITY_POSE

describe('TransformTree', () => {
  it('composes child translation', () => {
    const tree = TransformTree.fromFrames([
      { id: 'world', pose: I },
      { id: 'base', parentId: 'world', pose: { ...I, position: { x: 1, y: 0, z: 0 } } },
      { id: 'tip', parentId: 'base', pose: { ...I, position: { x: 0, y: 2, z: 0 } } },
    ])
    const pose = tree.poseInWorld('tip')
    expect(pose.position.x).toBeCloseTo(1)
    expect(pose.position.y).toBeCloseTo(2)
    expect(pose.position.z).toBeCloseTo(0)
  })

  it('throws on cycle', () => {
    expect(() => TransformTree.fromFrames([
      { id: 'a', parentId: 'b', pose: I },
      { id: 'b', parentId: 'a', pose: I },
    ])).toThrow(/cycle/)
  })

  it('throws on missing frame id at query', () => {
    const tree = TransformTree.fromFrames([])
    expect(() => tree.worldMatrix('missing')).toThrow(/missing|unknown|frame/i)
    expect(() => tree.poseInWorld('missing')).toThrow(/missing|unknown|frame/i)
  })

  it('empty frames treats world as identity for omitted frameId', () => {
    const tree = TransformTree.fromFrames([])
    const pose = tree.poseInWorld('world')
    expect(pose.position.x).toBeCloseTo(0)
    expect(pose.position.y).toBeCloseTo(0)
    expect(pose.position.z).toBeCloseTo(0)
    expect(pose.orientation.w).toBeCloseTo(1)

    const m = tree.worldMatrix('world')
    const identity = identityMat4()
    for (let i = 0; i < 16; i++) {
      expect(m[i]).toBeCloseTo(identity[i]!)
    }
  })

  it('worldMatrix matches poseInWorld translation', () => {
    const tree = TransformTree.fromFrames([
      { id: 'world', pose: I },
      { id: 'base', parentId: 'world', pose: { ...I, position: { x: 3, y: 4, z: 5 } } },
    ])
    const pose = tree.poseInWorld('base')
    const m = tree.worldMatrix('base')
    const t = mat4Translation(m)
    expect(t.x).toBeCloseTo(pose.position.x)
    expect(t.y).toBeCloseTo(pose.position.y)
    expect(t.z).toBeCloseTo(pose.position.z)
  })
})