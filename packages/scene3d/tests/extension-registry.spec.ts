import { describe, expect, it } from 'vitest'
import { AxesExtension } from '../src/extension/axes.ts'
import { GroupExtension } from '../src/extension/group.ts'
import { InstancesExtension } from '../src/extension/instances.ts'
import { MeshExtension } from '../src/extension/mesh.ts'
import { ExtensionRegistry } from '../src/extension/registry.ts'
import { TransformTree } from '../src/model/transform-tree.ts'
import { parseSceneDocument } from '../src/protocol/index.ts'
import { NullRenderer } from '../src/render/null-renderer.ts'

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
})