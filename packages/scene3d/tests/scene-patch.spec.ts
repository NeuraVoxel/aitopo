import { describe, expect, it } from 'vitest'
import {
  applyScenePatch,
  invertScenePatch,
  parseSceneDocument,
} from '../src/protocol/index.ts'

const empty = () => parseSceneDocument({ version: 1, entities: [] })

describe('applyScenePatch', () => {
  it('adds and removes an entity', () => {
    let doc = empty()
    doc = applyScenePatch(doc, {
      ops: [{ op: 'addEntity', entity: { id: 'e1', kind: 'axes' } }],
    })
    expect(doc.entities).toHaveLength(1)
    doc = applyScenePatch(doc, { ops: [{ op: 'removeEntity', id: 'e1' }] })
    expect(doc.entities).toHaveLength(0)
  })

  it('updateEntity merges params shallowly', () => {
    let doc = applyScenePatch(empty(), {
      ops: [{ op: 'addEntity', entity: { id: 'e1', kind: 'mesh', params: { primitive: 'box' } } }],
    })
    doc = applyScenePatch(doc, {
      ops: [{ op: 'updateEntity', id: 'e1', patch: { params: { primitive: 'sphere' } } }],
    })
    expect(doc.entities[0]?.params).toEqual({ primitive: 'sphere' })
  })

  it('fails loud on a frame cycle or a dangling entity frameId', () => {
    const pose = { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }
    const doc = parseSceneDocument({
      version: 1,
      frames: [{ id: 'a', pose }],
      entities: [],
    })
    expect(() => applyScenePatch(doc, {
      ops: [
        { op: 'upsertFrame', frame: { id: 'b', parentId: 'a', pose } },
        { op: 'upsertFrame', frame: { id: 'a', parentId: 'b', pose } },
      ],
    })).toThrow(/cycle/)
    expect(doc.frames?.map(frame => frame.id)).toEqual(['a'])

    const withEntity = applyScenePatch(empty(), {
      ops: [{ op: 'addEntity', entity: { id: 'e1', kind: 'axes' } }],
    })
    expect(() => applyScenePatch(withEntity, {
      ops: [{ op: 'updateEntity', id: 'e1', patch: { frameId: 'missing' } }],
    })).toThrow(/frameId/)
    expect(withEntity.entities[0]?.frameId).toBeUndefined()
  })

  it('fails loud on missing entity id for update/remove', () => {
    const doc = empty()
    expect(() => applyScenePatch(doc, {
      ops: [{ op: 'updateEntity', id: 'missing', patch: { visible: false } }],
    })).toThrow(/missing/)
    expect(() => applyScenePatch(doc, {
      ops: [{ op: 'removeEntity', id: 'missing' }],
    })).toThrow(/missing/)
  })

  it('invert round-trips addEntity', () => {
    const before = empty()
    const patch = { ops: [{ op: 'addEntity' as const, entity: { id: 'e1', kind: 'axes' as const } }] }
    const inverse = invertScenePatch(before, patch)
    const after = applyScenePatch(before, patch)
    const restored = applyScenePatch(after, { ops: inverse })
    expect(restored.entities).toEqual(before.entities)
  })
})