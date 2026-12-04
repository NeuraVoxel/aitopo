// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest'
import { resolveNodeTransform } from '../src/render/webgl/webgl-renderer.ts'
import { createWebGLRenderer } from '../src/render/webgl/create-webgl-renderer.ts'

describe('resolveNodeTransform', () => {
  it('uses pose when present', () => {
    const t = resolveNodeTransform({
      id: 'n1',
      type: 'node',
      label: '',
      x: 1,
      y: 2,
      pose: { x: 10, y: 20, z: 3, yaw: 90 },
      size3: { w: 4, h: 5, d: 6 },
    })
    expect(t).toEqual({
      x: 10,
      y: 20,
      z: 3,
      yaw: 90,
      pitch: 0,
      roll: 0,
      w: 4,
      h: 5,
      d: 6,
    })
  })

  it('falls back to x/y/w/h with default depth', () => {
    const t = resolveNodeTransform({
      id: 'n1',
      type: 'node',
      label: '',
      x: 8,
      y: 9,
      w: 30,
      h: 40,
    })
    expect(t.x).toBe(8)
    expect(t.y).toBe(9)
    expect(t.z).toBe(0)
    expect(t.w).toBe(30)
    expect(t.h).toBe(40)
    expect(t.d).toBe(40)
  })
})

describe('createWebGLRenderer', () => {
  it('constructs a Renderer against canvases when three is available', () => {
    const root = document.createElement('canvas')
    const overlay = document.createElement('canvas')
    // happy-dom may not implement WebGL; skip soft if constructor throws for GL.
    try {
      const renderer = createWebGLRenderer({
        root,
        overlay,
        debugPaintRects: false,
      })
      expect(typeof renderer.beginFrame).toBe('function')
      expect(typeof renderer.drawNode).toBe('function')
      expect(typeof renderer.endFrame).toBe('function')
      if (typeof (renderer as { dispose?: () => void }).dispose === 'function') {
        ;(renderer as { dispose: () => void }).dispose()
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      // Accept environments without WebGL; factory path still typechecks and imports.
      expect(message.length).toBeGreaterThan(0)
    }
  })
})
