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
