// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'
import { createWebGLRuntime } from '../src/render/webgl/runtime/create-webgl-runtime.ts'
import type { GraphCamera3 } from '../src/protocol/types.ts'

describe('createWebGLRuntime', () => {
  it('throws a clear error when three is explicitly unavailable', () => {
    const canvas = document.createElement('canvas')
    expect(() =>
      createWebGLRuntime({
        canvas,
        three: null,
      }),
    ).toThrow(/three peer dependency is required for WebGLRuntime/i)
  })

  it('constructs a Runtime with injectable three and supports projection stubs', () => {
    const canvas = document.createElement('canvas')
    const runtime = createWebGLRuntime({
      canvas,
      three: {} as never,
    })
    expect(runtime.getProjection()).toBe('ortho')
    runtime.setProjection('perspective')
    expect(runtime.getProjection()).toBe('perspective')
    expect(runtime.hitTestScreen(0, 0)).toBeNull()
    runtime.dispose()
  })
})

describe('WebGLRuntime CameraRig', () => {
  it('switches ortho and perspective without dispose and round-trips camera3', async () => {
    const THREE = await import('three')
    const canvas = document.createElement('canvas')
    canvas.width = 200
    canvas.height = 100
    const runtime = createWebGLRuntime({ canvas, three: THREE })

    expect(runtime.getProjection()).toBe('ortho')
    runtime.setProjection('perspective')
    expect(runtime.getProjection()).toBe('perspective')
    runtime.setProjection('ortho')
    expect(runtime.getProjection()).toBe('ortho')

    const camera3: GraphCamera3 = {
      position: { x: 10, y: 20, z: 30 },
      target: { x: 1, y: 2, z: 3 },
      up: { x: 0, y: 1, z: 0 },
      fov: 45,
    }
    runtime.setCamera3(camera3)
    expect(runtime.getCamera3()).toEqual(camera3)

    runtime.setProjection('perspective')
    expect(runtime.getCamera3()?.fov).toBe(45)

    runtime.dispose()
  })
})
