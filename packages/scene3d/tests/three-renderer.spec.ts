import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { AxesExtension } from '../src/extension/axes.ts'
import { InstancesExtension } from '../src/extension/instances.ts'
import { MeshExtension } from '../src/extension/mesh.ts'
import type { ExtensionContext } from '../src/extension/types.ts'
import { TransformTree } from '../src/model/transform-tree.ts'
import { IDENTITY_ORIENTATION, IDENTITY_POSE, parseSceneDocument } from '../src/protocol/index.ts'
import type { SceneEntity } from '../src/protocol/types.ts'
import { NullRenderer } from '../src/render/null-renderer.ts'
import { SceneHost } from '../src/host/scene-host.ts'
import { ThreeRenderer } from '../src/render/three/three-renderer.ts'

const srcDir = fileURLToPath(new URL('../src/', import.meta.url))

function walk(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else files.push(full)
  }
  return files
}

function hasWebGL(): boolean {
  if (typeof WebGLRenderingContext === 'undefined') return false
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl') || canvas.getContext('webgl2'))
  } catch {
    return false
  }
}

function gpuBag() {
  const added: unknown[] = []
  const registered: string[] = []
  const unregistered: string[] = []
  return {
    added,
    registered,
    unregistered,
    gpu: {
      scene: {
        add(object: unknown) {
          added.push(object)
        },
      },
      registerPickObject(entityId: string) {
        registered.push(entityId)
      },
      unregisterPickObject(entityId: string) {
        unregistered.push(entityId)
      },
    },
  }
}

function ctx(gpu: unknown, extra?: Partial<ExtensionContext>): ExtensionContext {
  return {
    renderer: new NullRenderer(),
    tree: TransformTree.fromFrames([]),
    gpu,
    ...extra,
  }
}

describe('three import boundary', () => {
  it('imports three only under src/render/three', () => {
    const threeImport = /from\s+['"]three(?:\/|['"])|import\(\s*['"]three(?:\/|['"])/
    const offenders: string[] = []
    for (const file of walk(srcDir)) {
      if (!file.endsWith('.ts')) continue
      const rel = path.relative(srcDir, file)
      if (rel.startsWith(`render${path.sep}three${path.sep}`)) continue
      if (threeImport.test(readFileSync(file, 'utf8'))) offenders.push(rel)
    }
    expect(offenders).toEqual([])
  })
})

describe('extensions with a three gpu bag', () => {
  it('places an axes helper in the parent frame and registers it', () => {
    const bag = gpuBag()
    const tree = TransformTree.fromFrames([
      { id: 'world', pose: IDENTITY_POSE },
      {
        id: 'f',
        parentId: 'world',
        pose: { position: { x: 3, y: 0, z: 0 }, orientation: IDENTITY_ORIENTATION },
      },
    ])
    const entity: SceneEntity = {
      id: 'a',
      kind: 'axes',
      frameId: 'f',
      pose: { position: { x: 1, y: 0, z: 0 }, orientation: IDENTITY_ORIENTATION },
    }
    const renderable = new AxesExtension().create(entity, { ...ctx(bag.gpu), tree })
    renderable.sync(entity, { ...ctx(bag.gpu), tree })
    expect(bag.registered).toEqual(['a'])
    const object = bag.added[0] as { position: { x: number } }
    expect(object.position.x).toBeCloseTo(4)
    renderable.dispose()
    expect(bag.unregistered).toEqual(['a'])
  })

  it('builds a mesh primitive and hides it when the entity is not visible', () => {
    const bag = gpuBag()
    const entity: SceneEntity = {
      id: 'm',
      kind: 'mesh',
      visible: false,
      params: { primitive: 'box', size: [2, 1, 1] },
    }
    const renderable = new MeshExtension().create(entity, ctx(bag.gpu))
    renderable.sync(entity, ctx(bag.gpu))
    expect(bag.registered).toEqual(['m'])
    expect((bag.added[0] as { visible: boolean }).visible).toBe(false)
    renderable.dispose()
  })

  it('reports a glTF load failure and does not register a pick object', async () => {
    const bag = gpuBag()
    const errors: string[] = []
    const entity: SceneEntity = { id: 'm', kind: 'mesh', params: { primitive: 'box', uri: 'missing.glb' } }
    const extensionCtx = ctx(bag.gpu, {
      loadGltf: async () => {
        throw new Error('boom')
      },
      reportError: (message) => {
        errors.push(message)
      },
    })
    const renderable = new MeshExtension().create(entity, extensionCtx)
    renderable.sync(entity, extensionCtx)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(errors[0]).toContain('boom')
    expect(bag.registered).toEqual([])
    renderable.dispose()
  })

  it('registers one instanced mesh for many poses', () => {
    const bag = gpuBag()
    const pose = IDENTITY_POSE
    const entity: SceneEntity = {
      id: 'row',
      kind: 'instances',
      params: { primitive: 'box', poses: [pose, pose, pose] },
    }
    const renderable = new InstancesExtension().create(entity, ctx(bag.gpu))
    renderable.sync(entity, ctx(bag.gpu))
    expect(bag.registered).toEqual(['row'])
    expect((bag.added[0] as { count: number }).count).toBe(3)
    renderable.dispose()
  })
})

describe('ThreeRenderer.resize', () => {
  it('draws after applying the size', () => {
    const renderer = new ThreeRenderer()
    const proto = Object.getPrototypeOf(renderer) as {
      applySize(): void
      endFrame(): void
    }
    const applySize = proto.applySize
    const endFrame = proto.endFrame
    const order: string[] = []
    proto.applySize = function applySizeSpy(this: unknown) {
      order.push('size')
      return applySize.call(this)
    }
    proto.endFrame = function endFrameSpy(this: unknown) {
      order.push('draw')
      return endFrame.call(this)
    }
    try {
      renderer.resize(640, 480)
      expect(order).toEqual(['size', 'draw'])
    } finally {
      proto.applySize = applySize
      proto.endFrame = endFrame
    }
  })
})

describe('ThreeRenderer.getPerfSnapshot', () => {
  it('returns null before mount', () => {
    const renderer = new ThreeRenderer()
    expect(renderer.getPerfSnapshot()).toBeNull()
  })
})

describe('ThreeRenderer WebGL', () => {
  const run = hasWebGL() ? it : it.skip

  run('mounts axes, resizes, and destroys', () => {
    const renderer = new ThreeRenderer()
    const host = new SceneHost({ renderer })
    const el = document.createElement('div')
    document.body.appendChild(el)
    Object.defineProperty(el, 'clientWidth', { value: 320 })
    Object.defineProperty(el, 'clientHeight', { value: 240 })
    host.mount(el)
    host.load(parseSceneDocument({ version: 1, entities: [{ id: 'a', kind: 'axes' }] }))
    renderer.resize(640, 480)
    const snap = renderer.getPerfSnapshot()
    expect(snap).not.toBeNull()
    expect(snap!.drawCalls).toBeGreaterThanOrEqual(0)
    host.destroy()
    el.remove()
  })
})
