import { describe, expect, it } from 'vitest'
import { parseSceneDocument } from '../src/protocol/index.ts'

describe('parseSceneDocument', () => {
  it('accepts minimal document', () => {
    const doc = parseSceneDocument({ version: 1, entities: [] })
    expect(doc.version).toBe(1)
    expect(doc.entities).toEqual([])
  })

  it('accepts mesh entity with pose quaternion', () => {
    const doc = parseSceneDocument({
      version: 1,
      frames: [{ id: 'world', pose: { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } } }],
      entities: [{
        id: 'box1',
        kind: 'mesh',
        frameId: 'world',
        params: { primitive: 'box', size: [1, 1, 1] },
      }],
    })
    expect(doc.entities[0]?.kind).toBe('mesh')
  })

  it('fails loud on missing version', () => {
    expect(() => parseSceneDocument({ entities: [] })).toThrow(/SceneDocument parse failed/)
  })

  it('fails loud on duplicate entity ids', () => {
    expect(() => parseSceneDocument({
      version: 1,
      entities: [
        { id: 'a', kind: 'axes' },
        { id: 'a', kind: 'group' },
      ],
    })).toThrow(/duplicate/)
  })

  it('fails loud on duplicate frame ids', () => {
    const pose = { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }
    expect(() => parseSceneDocument({
      version: 1,
      frames: [{ id: 'a', pose }, { id: 'a', pose }],
      entities: [],
    })).toThrow(/duplicate/)
  })

  it('fails loud on unknown frame parentId', () => {
    expect(() => parseSceneDocument({
      version: 1,
      frames: [{
        id: 'child',
        parentId: 'missing',
        pose: { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } },
      }],
      entities: [],
    })).toThrow(/parentId/)
  })

  it('accepts an entity frameId of world when the frame list omits it', () => {
    const doc = parseSceneDocument({
      version: 1,
      entities: [{ id: 'a', kind: 'axes', frameId: 'world' }],
    })
    expect(doc.entities[0]?.frameId).toBe('world')
  })

  it('fails loud on a frame parent cycle', () => {
    const pose = { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }
    expect(() => parseSceneDocument({
      version: 1,
      frames: [
        { id: 'a', parentId: 'b', pose },
        { id: 'b', parentId: 'a', pose },
      ],
      entities: [],
    })).toThrow(/cycle/)
  })

  it('fails loud on an entity frameId that names no frame', () => {
    expect(() => parseSceneDocument({
      version: 1,
      entities: [{ id: 'a', kind: 'axes', frameId: 'missing' }],
    })).toThrow(/frameId/)
  })
})