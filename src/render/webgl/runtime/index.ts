/**
 * WebGLRuntime public surface (dual-mode ortho ↔ perspective).
 */

export type {
  ProjectionMode,
  ThreeModule,
  WebGLRuntime,
} from './types.ts'

export {
  createWebGLRuntime,
  createWebGLRuntimeAsync,
  resolveThreeModule,
  type CreateWebGLRuntimeOptions,
} from './create-webgl-runtime.ts'

export { createCameraRig, type CameraRig } from './camera-rig.ts'
export { createSceneSync, type SceneSync } from './scene-sync.ts'
export { createPickAdapter, type PickAdapter } from './pick-adapter.ts'
export { createRuntimeRendererBridge } from './renderer-bridge.ts'
