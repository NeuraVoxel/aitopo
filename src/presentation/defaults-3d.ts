/**
 * Geometric 3D Presenter defaults for PresentationRegistry.
 *
 * Slot markers only in v1 — mesh sync lives in WebGLRenderer.draw*.
 * Business packages register overrides (vehicle / lane / …) on top.
 */

import type { PresentationRegistry } from './registry.ts'
import type { BaseKind, Presenter } from './types.ts'

const IDENTITY_3D_PRESENTER: Presenter = {
  paint() {
    /* intentional no-op — 3D paint is WebGLRenderer.draw* */
  },
}

const BASE_KINDS_3D: readonly BaseKind[] = ['node', 'edge', 'group']

/**
 * Install geometric `'3d'` defaults for node / edge / group on `registry`.
 */
export function installGeometric3dDefaults(registry: PresentationRegistry): void {
  for (const baseKind of BASE_KINDS_3D) {
    registry.setDefault('3d', baseKind, IDENTITY_3D_PRESENTER)
  }
}
