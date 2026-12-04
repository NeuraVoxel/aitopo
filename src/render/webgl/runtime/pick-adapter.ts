/**
 * Raycast pick → document id for WebGLRuntime.
 */

import { AITOPO_ID_KEY } from '../primitives/box.ts'
import type { RuntimeCamera, RuntimeObject3D, RuntimeScene, ThreeModule } from './types.ts'

export interface PickAdapter {
  hitTestScreen(
    clientX: number,
    clientY: number,
    canvasWidth: number,
    canvasHeight: number,
  ): string | null
}

export interface CreatePickAdapterOptions {
  readonly THREE: ThreeModule
  readonly scene: RuntimeScene
  readonly getCamera: () => RuntimeCamera
  /**
   * Test double: return a document id without real raycasting.
   * When set, skips Raycaster.
   */
  readonly stubHitId?: string | null | (() => string | null)
}

/**
 * Build a pick adapter. Pass `stubHitId` in happy-dom tests without WebGL.
 */
export function createPickAdapter(options: CreatePickAdapterOptions): PickAdapter {
  const { THREE, scene, getCamera, stubHitId } = options
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  return {
    hitTestScreen(clientX, clientY, canvasWidth, canvasHeight) {
      if (stubHitId !== undefined) {
        return typeof stubHitId === 'function' ? stubHitId() : stubHitId
      }
      const w = Math.max(1, canvasWidth)
      const h = Math.max(1, canvasHeight)
      ndc.set((clientX / w) * 2 - 1, -(clientY / h) * 2 + 1)
      raycaster.setFromCamera(ndc, getCamera())
      const hits = raycaster.intersectObjects(scene.children, true)
      for (const hit of hits) {
        let obj: RuntimeObject3D | null = hit.object
        while (obj !== null) {
          const id = obj.userData[AITOPO_ID_KEY]
          if (typeof id === 'string') return id
          obj = obj.parent
        }
      }
      return null
    },
  }
}
