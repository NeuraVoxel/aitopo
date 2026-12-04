/**
 * Orthographic ↔ perspective camera pair for WebGLRuntime.
 */

import type { GraphCamera3 } from '../../../protocol/types.ts'
import type { ProjectionMode, RuntimeCamera, ThreeModule } from './types.ts'

const DEFAULT_FOV = 50
const DEFAULT_NEAR = 0.1
const DEFAULT_FAR = 100_000
const ORTHO_FRUSTUM = 400

export interface CameraRig {
  readonly ortho: RuntimeCamera
  readonly perspective: RuntimeCamera
  getProjection(): ProjectionMode
  setProjection(mode: ProjectionMode): void
  getActiveCamera(): RuntimeCamera
  getCamera3(): GraphCamera3 | undefined
  setCamera3(camera: GraphCamera3 | undefined): void
  setViewSize(width: number, height: number): void
  dispose(): void
}

/**
 * Build a CameraRig bound to a three module and initial canvas size.
 */
export function createCameraRig(
  THREE: ThreeModule,
  width: number,
  height: number,
): CameraRig {
  let projection: ProjectionMode = 'ortho'
  let sessionCamera3: GraphCamera3 | undefined

  const aspect = height > 0 ? width / height : 1
  const ortho = new THREE.OrthographicCamera(
    -ORTHO_FRUSTUM * aspect,
    ORTHO_FRUSTUM * aspect,
    ORTHO_FRUSTUM,
    -ORTHO_FRUSTUM,
    DEFAULT_NEAR,
    DEFAULT_FAR,
  )
  ortho.position.set(0, 0, 1000)
  ortho.lookAt(0, 0, 0)
  ortho.up.set(0, 1, 0)

  const perspective = new THREE.PerspectiveCamera(
    DEFAULT_FOV,
    aspect,
    DEFAULT_NEAR,
    DEFAULT_FAR,
  )
  perspective.position.set(0, 300, 1000)
  perspective.lookAt(0, 0, 0)
  perspective.up.set(0, 1, 0)

  const applyCamera3ToActive = (): void => {
    if (sessionCamera3 === undefined) return
    const cam = projection === 'ortho' ? ortho : perspective
    const { position, target, up, fov } = sessionCamera3
    cam.position.set(position.x, position.y, position.z)
    cam.up.set(up?.x ?? 0, up?.y ?? 1, up?.z ?? 0)
    cam.lookAt(target.x, target.y, target.z)
    if (projection === 'perspective' && fov !== undefined) {
      perspective.fov = fov
      perspective.updateProjectionMatrix()
    }
  }

  return {
    ortho,
    perspective,
    getProjection: () => projection,
    setProjection(mode) {
      projection = mode
      applyCamera3ToActive()
    },
    getActiveCamera: () => (projection === 'ortho' ? ortho : perspective),
    getCamera3: () => sessionCamera3,
    setCamera3(camera) {
      sessionCamera3 = camera
      applyCamera3ToActive()
    },
    setViewSize(nextWidth, nextHeight) {
      const nextAspect = nextHeight > 0 ? nextWidth / nextHeight : 1
      ortho.left = -ORTHO_FRUSTUM * nextAspect
      ortho.right = ORTHO_FRUSTUM * nextAspect
      ortho.top = ORTHO_FRUSTUM
      ortho.bottom = -ORTHO_FRUSTUM
      ortho.updateProjectionMatrix()
      perspective.aspect = nextAspect
      perspective.updateProjectionMatrix()
    },
    dispose() {
      /* cameras hold no GPU resources beyond matrices */
    },
  }
}
