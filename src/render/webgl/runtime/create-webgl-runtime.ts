/**
 * Factory for {@link WebGLRuntime}. Hosts import from `./webgl` so the default
 * package entry never statically requires a dual-mode Runtime mount.
 */

import type { GraphCamera3, GraphDocument, GraphPose } from '../../../protocol/types.ts'
import { createCameraRig, type CameraRig } from './camera-rig.ts'
import { createPickAdapter, type PickAdapter } from './pick-adapter.ts'
import { createSceneSync, type SceneSync } from './scene-sync.ts'
import type { ProjectionMode, ThreeModule, WebGLRuntime } from './types.ts'

export interface CreateWebGLRuntimeOptions {
  readonly canvas: HTMLCanvasElement
  /**
   * Inject three.js (tests / hosts). Pass `null` to force the missing-peer error.
   * When omitted, use {@link createWebGLRuntimeAsync}.
   * Typed loosely so real `three` packages assign without structural fights.
   */
  readonly three?: ThreeModule | (object & Record<string, unknown>) | null
  /** Optional pick stub for environments without WebGL raycasting. */
  readonly stubHitId?: string | null | (() => string | null)
}

const MISSING_THREE =
  'three peer dependency is required for WebGLRuntime; install three or pass options.three'

/**
 * Resolve three.js: explicit null → fail; inject → use; else dynamic import.
 */
export async function resolveThreeModule(
  three?: ThreeModule | object | null,
): Promise<ThreeModule> {
  if (three === null) {
    throw new Error(MISSING_THREE)
  }
  if (three !== undefined) {
    return three as ThreeModule
  }
  try {
    const mod: unknown = await import('three')
    return mod as ThreeModule
  } catch {
    throw new Error(MISSING_THREE)
  }
}

/**
 * Synchronous create when `three` is injected (including tests).
 * Pass `three: null` to assert the missing-peer path without dynamic import.
 */
export function createWebGLRuntime(
  options: CreateWebGLRuntimeOptions & {
    readonly three: ThreeModule | object | null
  },
): WebGLRuntime
export function createWebGLRuntime(
  options: CreateWebGLRuntimeOptions,
): WebGLRuntime
export function createWebGLRuntime(
  options: CreateWebGLRuntimeOptions,
): WebGLRuntime {
  if (options.three === null) {
    throw new Error(MISSING_THREE)
  }
  if (options.three === undefined) {
    throw new Error(
      `${MISSING_THREE} (call createWebGLRuntimeAsync when three is not injected)`,
    )
  }
  return buildRuntime(
    options.canvas,
    options.three as ThreeModule,
    options.stubHitId,
  )
}

/**
 * Async factory that loads the optional `three` peer when not injected.
 */
export async function createWebGLRuntimeAsync(
  options: CreateWebGLRuntimeOptions,
): Promise<WebGLRuntime> {
  const three = (await resolveThreeModule(options.three)) as ThreeModule
  return buildRuntime(options.canvas, three, options.stubHitId)
}

function hasSceneApi(three: ThreeModule): boolean {
  return (
    typeof (three as { Scene?: unknown }).Scene === 'function' &&
    typeof (three as { Mesh?: unknown }).Mesh === 'function' &&
    typeof (three as { BoxGeometry?: unknown }).BoxGeometry === 'function'
  )
}

function hasCameraApi(three: ThreeModule): boolean {
  return (
    typeof (three as { OrthographicCamera?: unknown }).OrthographicCamera ===
      'function' &&
    typeof (three as { PerspectiveCamera?: unknown }).PerspectiveCamera ===
      'function'
  )
}

function buildRuntime(
  canvas: HTMLCanvasElement,
  three: ThreeModule,
  stubHitId?: string | null | (() => string | null),
): WebGLRuntime {
  const width = Math.max(1, canvas.width || canvas.clientWidth || 1)
  const height = Math.max(1, canvas.height || canvas.clientHeight || 1)

  let rig: CameraRig | null = null
  if (hasCameraApi(three)) {
    rig = createCameraRig(three, width, height)
  }

  let sync: SceneSync | null = null
  let pick: PickAdapter | null = null
  if (hasSceneApi(three)) {
    sync = createSceneSync(three)
    if (rig !== null || stubHitId !== undefined) {
      pick = createPickAdapter({
        THREE: three,
        scene: sync.scene,
        getCamera: () => {
          if (rig === null) {
            throw new Error('WebGLRuntime pick requires CameraRig or stubHitId')
          }
          return rig.getActiveCamera()
        },
        ...(stubHitId !== undefined ? { stubHitId } : {}),
      })
    }
  }

  let projection: ProjectionMode = 'ortho'
  let disposed = false

  return {
    getProjection() {
      return rig?.getProjection() ?? projection
    },
    setProjection(mode) {
      projection = mode
      rig?.setProjection(mode)
    },
    getCamera3() {
      return rig?.getCamera3()
    },
    setCamera3(camera: GraphCamera3 | undefined) {
      rig?.setCamera3(camera)
    },
    syncDocument(doc: GraphDocument) {
      sync?.syncDocument(doc)
    },
    updatePose(id: string, pose: GraphPose) {
      sync?.updatePose(id, pose)
    },
    getObject(id: string) {
      return sync?.getObject(id)
    },
    hitTestScreen(clientX, clientY) {
      if (pick === null) return null
      const w = Math.max(1, canvas.width || canvas.clientWidth || 1)
      const h = Math.max(1, canvas.height || canvas.clientHeight || 1)
      return pick.hitTestScreen(clientX, clientY, w, h)
    },
    dispose() {
      if (disposed) return
      disposed = true
      sync?.dispose()
      sync = null
      pick = null
      rig?.dispose()
      rig = null
    },
  }
}
