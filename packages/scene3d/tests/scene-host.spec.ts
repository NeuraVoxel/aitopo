import { describe, expect, it } from 'vitest'
import { SceneHost } from '../src/host/scene-host.ts'
import type { MessageProjection } from '../src/projection/types.ts'
import { parseSceneDocument } from '../src/protocol/index.ts'
import type { ScenePatchOp } from '../src/protocol/index.ts'
import { NullRenderer } from '../src/render/null-renderer.ts'

function stubElement(): HTMLElement {
  return {
    appendChild() {},
    clientWidth: 800,
    clientHeight: 600,
  } as HTMLElement
}

describe('SceneHost', () => {
  it('load then apply updates document and keeps selection API', () => {
    const host = new SceneHost({ renderer: new NullRenderer() })
    host.mount(stubElement())
    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
    host.setSelection(['a'])
    expect(host.getSelection()).toEqual(['a'])
    host.apply({ ops: [{ op: 'removeEntity', id: 'a' }] })
    expect(host.getDocument().entities).toHaveLength(0)
    host.destroy()
  })

  it('projectMessage with noop does not throw', () => {
    const host = new SceneHost({ renderer: new NullRenderer() })
    host.mount(stubElement())
    host.load(parseSceneDocument({ version: 1, entities: [] }))
    host.projectMessage({ topic: '/x', schemaName: 'demo', receiveTime: 0, message: {} })
    host.destroy()
  })

  it('emits selectionChanged when selection updates', () => {
    const host = new SceneHost({ renderer: new NullRenderer() })
    host.mount(stubElement())
    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
    const events: unknown[] = []
    host.on((e) => events.push(e))
    host.setSelection(['a'])
    expect(events).toEqual([{ type: 'selectionChanged', ids: ['a'] }])
    host.destroy()
  })

  it('projectMessage applies non-empty projection ops', () => {
    const op: ScenePatchOp = { op: 'addEntity', entity: { id: 'b', kind: 'axes' } }
    const projection: MessageProjection = {
      project: () => [op],
    }
    const host = new SceneHost({ renderer: new NullRenderer(), projection })
    host.mount(stubElement())
    host.load(parseSceneDocument({ version: 1, entities: [] }))
    host.projectMessage({ topic: '/x', schemaName: 'demo', receiveTime: 0, message: {} })
    expect(host.getDocument().entities.map((e) => e.id)).toEqual(['b'])
    host.destroy()
  })

  it('destroy disposes renderer and registry', () => {
    const renderer = new NullRenderer()
    const host = new SceneHost({ renderer })
    host.mount(stubElement())
    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
    host.destroy()
    expect(renderer.disposeCount).toBe(1)
  })
})