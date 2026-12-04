/**
 * WebGL / three.js paint backend (optional peer).
 * Import from `@neuravoxel/aitopo` package export `./webgl` or this path —
 * do not pull three into the default Network entry.
 */

export {
  createWebGLRenderer,
  type CreateWebGLRenderer,
} from './create-webgl-renderer.ts'

export {
  WebGLRenderer,
  resolveNodeTransform,
  type WebGLRendererOptions,
} from './webgl-renderer.ts'

export {
  createCameraRig,
  createPickAdapter,
  createRuntimeRendererBridge,
  createSceneSync,
  createWebGLRuntime,
  createWebGLRuntimeAsync,
  resolveThreeModule,
  type CameraRig,
  type CreateWebGLRuntimeOptions,
  type PickAdapter,
  type ProjectionMode,
  type SceneSync,
  type ThreeModule,
  type WebGLRuntime,
} from './runtime/index.ts'

export {
  createBoxMesh,
  AITOPO_ID_KEY,
  AITOPO_KIND_KEY,
} from './primitives/box.ts'
