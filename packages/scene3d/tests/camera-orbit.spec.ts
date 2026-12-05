import { describe, expect, it } from 'vitest'
import { createOrbitState, orbitDrag, orbitZoom } from '../src/host/camera-orbit.ts'

describe('camera orbit', () => {
  it('orbitDrag updates azimuth', () => {
    const cam = createOrbitState({
      target: { x: 0, y: 0, z: 0 },
      position: { x: 0, y: 0, z: 5 },
    })
    const next = orbitDrag(cam, { dx: 10, dy: 0 })
    expect(next.position.x).not.toBeCloseTo(cam.position.x)
    expect(next.mode).toBe('orbit')
    expect(cam.position.x).toBe(0)
  })

  it('drag up raises the camera', () => {
    const cam = createOrbitState({
      target: { x: 0, y: 0, z: 0 },
      position: { x: 0, y: 0, z: 5 },
    })
    const next = orbitDrag(cam, { dx: 0, dy: -40 })
    expect(next.position.y).toBeGreaterThan(cam.position.y)
  })

  it('wheel deltaY increases radius', () => {
    const cam = createOrbitState({
      target: { x: 0, y: 0, z: 0 },
      position: { x: 0, y: 0, z: 5 },
    })
    const next = orbitZoom(cam, 100)
    const radius = Math.hypot(next.position.x, next.position.y, next.position.z)
    expect(radius).toBeGreaterThan(5)
  })
})
