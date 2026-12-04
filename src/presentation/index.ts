/**
 * Presentation layer: RenderMode Presenters and PresentationRegistry.
 */

export type {
  BaseKind,
  HitResult,
  MissingPresenterInfo,
  Presenter,
  RenderMode,
} from './types.ts'

export {
  presenterKeyForEdge,
  presenterKeyForGroup,
  presenterKeyForNode,
} from './keys.ts'

export {
  PresentationRegistry,
  type PresentationRegistryOptions,
} from './registry.ts'

export { installGeometric2dDefaults } from './defaults-2d.ts'
export { installGeometric3dDefaults } from './defaults-3d.ts'
export { installGeometricWebglDefaults } from './defaults-webgl.ts'
