/**
 * 3D orbit / pan / dolly camera interaction (RenderMode `'3d'`).
 *
 * v1: session-only camera3 on the host via optional {@link OrbitCameraHost};
 * document `camera3` persistence is a later host choice.
 */

import type { GraphCamera3 } from '../protocol/types.ts'
import type { Interaction, InteractionHost } from './types.ts'

/** Optional host facet for 3D camera session state. */
export interface OrbitCameraHost {
  getCamera3(): GraphCamera3
  setCamera3(camera: GraphCamera3): void
}

function isOrbitHost(network: InteractionHost): network is InteractionHost & OrbitCameraHost {
  const host = network as unknown as Partial<OrbitCameraHost>
  return typeof host.getCamera3 === 'function' && typeof host.setCamera3 === 'function'
}

const DEFAULT_CAMERA3: GraphCamera3 = {
  position: { x: 0, y: -800, z: 600 },
  target: { x: 0, y: 0, z: 0 },
  up: { x: 0, y: 0, z: 1 },
  fov: 50,
}

/**
 * Pointer-drag orbit + wheel dolly. No-op when the host lacks camera3 accessors
 * (fail soft for incomplete hosts; Network installs the facet when 3d-ready).
 */
export class OrbitCameraInteraction implements Interaction {
  attach(network: InteractionHost): () => void {
    if (!isOrbitHost(network)) {
      return () => {
        /* nothing to dispose */
      }
    }
    const el = network.getViewElement()
    if (el === null) {
      return () => {
        /* unmounted */
      }
    }

    let dragging = false
    let lastX = 0
    let lastY = 0

    const onPointerDown = (e: PointerEvent): void => {
      if (e.button !== 0) return
      dragging = true
      lastX = e.clientX
      lastY = e.clientY
      el.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent): void => {
      if (!dragging) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      const cam = network.getCamera3()
      // Horizontal drag yaws around target; vertical drag adjusts elevation distance.
      const yaw = dx * 0.005
      const pos = { ...cam.position }
      const tx = cam.target.x
      const ty = cam.target.y
      const cos = Math.cos(yaw)
      const sin = Math.sin(yaw)
      const rx = pos.x - tx
      const ry = pos.y - ty
      pos.x = tx + rx * cos - ry * sin
      pos.y = ty + rx * sin + ry * cos
      pos.z = Math.max(10, pos.z - dy * 2)
      network.setCamera3({ ...cam, position: pos })
      network.requestPaint()
    }
    const onPointerUp = (e: PointerEvent): void => {
      dragging = false
      try {
        el.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
    }
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault()
      const cam = network.getCamera3()
      const factor = e.deltaY > 0 ? 1.08 : 1 / 1.08
      const pos = {
        x: cam.target.x + (cam.position.x - cam.target.x) * factor,
        y: cam.target.y + (cam.position.y - cam.target.y) * factor,
        z: cam.target.z + (cam.position.z - cam.target.z) * factor,
      }
      network.setCamera3({ ...cam, position: pos })
      network.requestPaint()
    }

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('wheel', onWheel)
    }
  }
}

export { DEFAULT_CAMERA3 }
