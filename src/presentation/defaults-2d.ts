/**
 * Geometric 2D Presenter defaults for PresentationRegistry.
 *
 * Identity / no-op adapters: Canvas2D paint still runs through ViewSet →
 * Canvas2DRenderer. These slots exist so resolve always finds a default for
 * `node` / `edge` / `group` under mode `'2d'` (business overrides register on top).
 */

import type { PresentationRegistry } from './registry.ts'
import type { BaseKind, Presenter } from './types.ts'

/** Shared no-op Presenter; paint path is not re-plumbed through Presenters yet. */
const IDENTITY_2D_PRESENTER: Presenter = {
  paint() {
    /* intentional no-op — 2D paint stays ViewSet → Canvas2DRenderer */
  },
}

const BASE_KINDS_2D: readonly BaseKind[] = ['node', 'edge', 'group']

/**
 * Install geometric `'2d'` defaults for node / edge / group on `registry`.
 * Idempotent replace of the same slots.
 */
export function installGeometric2dDefaults(registry: PresentationRegistry): void {
  for (const baseKind of BASE_KINDS_2D) {
    registry.setDefault('2d', baseKind, IDENTITY_2D_PRESENTER)
  }
}
