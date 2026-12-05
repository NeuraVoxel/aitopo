import { describe, expect, it } from 'vitest'
import type { SceneExtension } from '../src/extension/types.ts'
import { SceneHost } from '../src/host/scene-host.ts'
import type { MessageProjection } from '../src/projection/types.ts'
import { parseSceneDocument } from '../src/protocol/index.ts'
import type { SceneCamera, SceneDocument, ScenePatchOp } from '../src/protocol/index.ts'
import { NullRenderer } from '../src/render/null-renderer.ts'
import type { Renderer } from '../src/render/types.ts'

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

  it('orbits, hovers, and selects when the renderer enables picking', () => {
    const renderer = new PickingRenderer()
    const el = interactiveElement()
    const host = new SceneHost({ renderer })
    const events: string[] = []
    host.on((event) => events.push(event.type))
    host.mount(el)
    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
    renderer.hits = ['a']

    el.emit('wheel', { deltaY: 200, preventDefault() {} })
    expect(host.getDocument().camera?.position.z).toBeGreaterThan(5)
    expect(events).toContain('cameraChanged')

    el.emit('pointermove', { pointerId: 1, clientX: 4, clientY: 4, offsetX: 4, offsetY: 4 })
    expect(events).toContain('hoverChanged')

    el.emit('pointerdown', { button: 0, pointerId: 1, clientX: 10, clientY: 10, offsetX: 10, offsetY: 10 })
    el.emit('pointerup', { button: 0, pointerId: 1, clientX: 10, clientY: 10, offsetX: 10, offsetY: 10 })
    expect(host.getSelection()).toEqual(['a'])

    const zoomed = host.getDocument().camera
    host.destroy()
    el.emit('wheel', { deltaY: 200, preventDefault() {} })
    expect(host.getDocument().camera).toEqual(zoomed)
  })

  it('does not select an unpickable hit or a drag', () => {
    const renderer = new PickingRenderer()
    const el = interactiveElement()
    const host = new SceneHost({ renderer })
    host.mount(el)
    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes', pickable: false }] }))
    renderer.hits = ['a']
    el.emit('pointerdown', { button: 0, pointerId: 1, clientX: 0, clientY: 0, offsetX: 1, offsetY: 1 })
    el.emit('pointerup', { button: 0, pointerId: 1, clientX: 0, clientY: 0, offsetX: 1, offsetY: 1 })
    expect(host.getSelection()).toEqual([])

    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
    el.emit('pointerdown', { button: 0, pointerId: 1, clientX: 0, clientY: 0, offsetX: 1, offsetY: 1 })
    el.emit('pointermove', { pointerId: 1, clientX: 30, clientY: 0, offsetX: 30, offsetY: 1 })
    el.emit('pointerup', { button: 0, pointerId: 1, clientX: 30, clientY: 0, offsetX: 30, offsetY: 1 })
    expect(host.getSelection()).toEqual([])
    expect(host.getDocument().camera?.position.x).not.toBeCloseTo(0)
    host.destroy()
  })

  it('emits error when a mesh uri fails to load', async () => {
    const bag = {
      scene: { add() {} },
      registerPickObject() {},
      unregisterPickObject() {},
    }
    const renderer = new BagRenderer(bag)
    const errors: string[] = []
    const host = new SceneHost({
      renderer,
      assetLoader: {
        async loadGltf() {
          throw new Error('boom')
        },
      },
    })
    host.on((event) => {
      if (event.type === 'error') errors.push(event.message)
    })
    host.mount(stubElement())
    host.load(
      parseSceneDocument({
        version: 1,
        entities: [{ id: 'm', kind: 'mesh', params: { primitive: 'box', uri: 'missing.glb' } }],
      }),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(errors[0]).toContain('boom')
    host.destroy()
  })

  it('load and apply keep the previous document when the frame graph or sync fails', () => {
    const live = new Set<string>()
    const extension: SceneExtension = {
      claimedKinds: ['bomb'],
      create(entity) {
        live.add(entity.id)
        return {
          entityId: entity.id,
          sync() {
            if (entity.id === 'bad') throw new Error('sync failed')
          },
          dispose() {
            live.delete(entity.id)
          },
        }
      },
    }
    const renderer = new PickingRenderer()
    const host = new SceneHost({ renderer, extensions: [extension] })
    host.mount(interactiveElement())
    const camera: SceneCamera = {
      mode: 'orbit',
      target: { x: 0, y: 0, z: 0 },
      position: { x: 1, y: 2, z: 3 },
    }
    const pose = { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } }
    host.load({ version: 1, entities: [{ id: 'keep', kind: 'bomb' }], camera })
    const published = host.getDocument()
    const camerasAfterLoad = renderer.synced.length

    const cyclic: SceneDocument = {
      version: 1,
      entities: [{ id: 'keep', kind: 'bomb' }],
      frames: [
        { id: 'a', parentId: 'b', pose },
        { id: 'b', parentId: 'a', pose },
      ],
      camera,
    }
    expect(() => host.load(cyclic)).toThrow(/cycle/)
    expect(host.getDocument()).toBe(published)
    expect(renderer.synced).toHaveLength(camerasAfterLoad)
    expect(live).toEqual(new Set(['keep']))

    expect(() => host.load({
      version: 1,
      entities: [{ id: 'keep', kind: 'bomb', frameId: 'missing' }],
      camera,
    })).toThrow(/frameId/)
    expect(host.getDocument()).toBe(published)
    expect(live).toEqual(new Set(['keep']))

    expect(() => host.load({
      version: 1,
      entities: [{ id: 'bad', kind: 'bomb' }],
      camera: { ...camera, position: { x: 9, y: 9, z: 9 } },
    })).toThrow(/sync failed/)
    expect(host.getDocument()).toBe(published)
    expect(live).toEqual(new Set(['keep']))
    expect(renderer.synced[renderer.synced.length - 1]).toEqual(camera)

    expect(() => host.apply({
      ops: [{ op: 'addEntity', entity: { id: 'bad', kind: 'bomb' } }],
    })).toThrow(/sync failed/)
    expect(host.getDocument()).toBe(published)
    expect(live).toEqual(new Set(['keep']))
    host.destroy()
  })
})

class PickingRenderer extends NullRenderer implements Renderer {
  readonly capabilities = { picking: true as const }
  hits: readonly string[] = []
  synced: SceneCamera[] = []

  syncCamera(camera: SceneCamera): void {
    this.synced.push(camera)
  }

  pickAt(): readonly string[] {
    return this.hits
  }
}

class BagRenderer extends NullRenderer {
  readonly gpu: unknown

  constructor(gpu: unknown) {
    super()
    this.gpu = gpu
  }
}

function interactiveElement(): HTMLElement & { emit(type: string, ev: object): void } {
  const listeners = new Map<string, Set<(ev: Event) => void>>()
  const el = {
    clientWidth: 800,
    clientHeight: 600,
    appendChild() {},
    addEventListener(type: string, fn: (ev: Event) => void) {
      const set = listeners.get(type) ?? new Set<(ev: Event) => void>()
      set.add(fn)
      listeners.set(type, set)
    },
    removeEventListener(type: string, fn: (ev: Event) => void) {
      listeners.get(type)?.delete(fn)
    },
    emit(type: string, ev: object) {
      for (const fn of listeners.get(type) ?? []) fn(ev as Event)
    },
  }
  return el as HTMLElement & { emit(type: string, ev: object): void }
}