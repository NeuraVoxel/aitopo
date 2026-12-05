import { describe, expect, it } from 'vitest'
import { AxesExtension } from '../src/extension/axes.ts'
import { GroupExtension } from '../src/extension/group.ts'
import { InstancesExtension } from '../src/extension/instances.ts'
import { MeshExtension } from '../src/extension/mesh.ts'
import { ExtensionRegistry } from '../src/extension/registry.ts'
import type { StubRenderable } from '../src/extension/stub-renderable.ts'
import { TransformTree } from '../src/model/transform-tree.ts'
import { parseSceneDocument } from '../src/protocol/index.ts'
import { NullRenderer } from '../src/render/null-renderer.ts'

function builtinRegistry(): ExtensionRegistry {
  return new ExtensionRegistry([
    new GroupExtension(),
    new AxesExtension(),
    new MeshExtension(),
    new InstancesExtension(),
  ])
}

const ctx = () => ({
  renderer: new NullRenderer(),
  tree: TransformTree.fromFrames([]),
  gpu: null,
})

describe('ExtensionRegistry', () => {
  it('syncs axes and ignores unknown kinds', () => {
    const registry = new ExtensionRegistry([
      new GroupExtension(),
      new AxesExtension(),
      new MeshExtension(),
      new InstancesExtension(),
    ])
    const doc = parseSceneDocument({
      version: 1,
      entities: [
        { id: 'a', kind: 'axes' },
        { id: 'u', kind: 'point_cloud' },
      ],
    })
    const renderer = new NullRenderer()
    registry.syncDocument(doc, { renderer, tree: TransformTree.fromFrames([]), gpu: null })
    expect(registry.debugRenderableIds()).toEqual(['a'])
  })

  it('recreates renderable when kind changes, drops removed ids, and disposes on unknown kind', () => {
    const registry = builtinRegistry()

    registry.syncDocument(
      parseSceneDocument({
        version: 1,
        entities: [
          { id: 'x', kind: 'axes' },
          { id: 'gone', kind: 'mesh', params: { primitive: 'box' } },
        ],
      }),
      ctx(),
    )
    const axesRenderable = registry.debugRenderable('x') as StubRenderable
    expect(registry.debugRenderableIds()).toEqual(['gone', 'x'])

    registry.syncDocument(
      parseSceneDocument({
        version: 1,
        entities: [{ id: 'x', kind: 'mesh', params: { primitive: 'sphere' } }],
      }),
      ctx(),
    )
    const meshRenderable = registry.debugRenderable('x') as StubRenderable
    expect(axesRenderable.disposed).toBe(true)
    expect(meshRenderable).not.toBe(axesRenderable)
    expect(meshRenderable.lastSynced?.kind).toBe('mesh')
    expect(registry.debugRenderableIds()).toEqual(['x'])

    registry.syncDocument(
      parseSceneDocument({
        version: 1,
        entities: [{ id: 'x', kind: 'point_cloud' }],
      }),
      ctx(),
    )
    expect(meshRenderable.disposed).toBe(true)
    expect(registry.debugRenderable('x')).toBeUndefined()
    expect(registry.debugRenderableIds()).toEqual([])
  })
})