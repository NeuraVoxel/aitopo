// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'
import type { GraphDocument } from '../src/protocol/types.ts'
import { createWebGLRuntime } from '../src/render/webgl/runtime/create-webgl-runtime.ts'

function emptyDoc(nodes: GraphDocument['nodes']): GraphDocument {
  return {
    version: 1,
    nodes,
    edges: [],
    groups: [],
    paths: [],
    shapeNodes: [],
  }
}

describe('SceneSync pose hot path', () => {
  it('keeps object identity across sync and updatePose', async () => {
    const THREE = await import('three')
    const canvas = document.createElement('canvas')
    const runtime = createWebGLRuntime({ canvas, three: THREE })

    runtime.syncDocument(
      emptyDoc([
        {
          id: 'a',
          type: 'cabinet',
          label: '',
          x: 0,
          y: 0,
          w: 10,
          h: 20,
          pose: { x: 0, y: 0, z: 0 },
        },
        {
          id: 'b',
          type: 'cabinet',
          label: '',
          x: 50,
          y: 0,
          w: 10,
          h: 20,
          pose: { x: 50, y: 0, z: 0 },
        },
      ]),
    )

    const objA = runtime.getObject('a')
    const objB = runtime.getObject('b')
    expect(objA).toBeDefined()
    expect(objB).toBeDefined()

    runtime.updatePose('a', { x: 100, y: 200, z: 5, yaw: 90 })
    expect(runtime.getObject('a')).toBe(objA)
    expect(objA!.position.x).toBeCloseTo(100 + 5) // center = pose.x + w/2
    expect(objA!.position.y).toBeCloseTo(200 + 10)
    expect(objA!.position.z).toBeCloseTo(5 + 10) // d defaults from h

    runtime.syncDocument(
      emptyDoc([
        {
          id: 'a',
          type: 'cabinet',
          label: '',
          x: 100,
          y: 200,
          w: 10,
          h: 20,
          pose: { x: 100, y: 200, z: 5, yaw: 90 },
        },
        {
          id: 'b',
          type: 'cabinet',
          label: '',
          x: 50,
          y: 0,
          w: 10,
          h: 20,
          pose: { x: 50, y: 0, z: 0 },
        },
      ]),
    )
    expect(runtime.getObject('a')).toBe(objA)
    expect(runtime.getObject('b')).toBe(objB)

    runtime.dispose()
  })
})

describe('WebGLRuntime pick stub', () => {
  it('returns stubHitId from hitTestScreen', async () => {
    const THREE = await import('three')
    const canvas = document.createElement('canvas')
    const runtime = createWebGLRuntime({
      canvas,
      three: THREE,
      stubHitId: 'vehicle-1',
    })
    expect(runtime.hitTestScreen(10, 10)).toBe('vehicle-1')
    runtime.dispose()
  })
})
