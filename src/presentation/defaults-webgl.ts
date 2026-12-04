/**
 * Geometric WebGL Presenter defaults (kind-primary) for PresentationRegistry.
 * Mesh updates are owned by WebGLRuntime SceneSync in dual-mode; these slots
 * mark resolve coverage for hosts / vertical packs.
 */

import type { PresentationRegistry } from './registry.ts'
import type { BaseKind, Presenter } from './types.ts'

const IDENTITY_WEBGL_PRESENTER: Presenter = {
  paint() {
    /* SceneSync / Runtime owns box/line draw in v1 */
  },
}

const BASE_KINDS: readonly BaseKind[] = ['node', 'edge', 'group']

/**
 * Install kind-primary geometric defaults for WebGL dual-mode hosts.
 */
export function installGeometricWebglDefaults(
  registry: PresentationRegistry,
): void {
  for (const baseKind of BASE_KINDS) {
    registry.setDefaultByKind(baseKind, IDENTITY_WEBGL_PRESENTER)
  }
}
