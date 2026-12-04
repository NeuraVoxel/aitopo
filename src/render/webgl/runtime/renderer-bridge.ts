/**
 * Minimal {@link Renderer} that delegates pick to {@link WebGLRuntime}.
 * Used when dual-mode mounts Runtime without a full WebGLRenderer paint path.
 */

import type { Renderer } from '../../canvas2d.ts'
import type { WebGLRuntime } from './types.ts'

type HitCapable = Renderer & {
  hitTestScreen3d: (
    screenX: number,
    screenY: number,
  ) => { id: string; kind: string } | null
  dispose: () => void
}

/**
 * Build a no-op paint Renderer whose 3d hit + dispose bind to the Runtime.
 */
export function createRuntimeRendererBridge(runtime: WebGLRuntime): HitCapable {
  const noop = (): void => {
    /* dual-mode bridge: SceneSync / Presenters own mesh updates in later chunks */
  }
  return {
    beginFrame: noop,
    drawGroup: noop,
    drawEdge: noop,
    drawPath: noop,
    drawShapeNode: noop,
    drawNode: noop,
    endFrame: noop,
    drawSelectionOverlay: noop,
    drawHoverOverlay: noop,
    drawMarquee: noop,
    drawEdgeRubberBand: noop,
    drawLazyMoveGhost: noop,
    drawResizeHandle: noop,
    drawEdgeBendHandle: noop,
    hitTestScreen3d(screenX, screenY) {
      const id = runtime.hitTestScreen(screenX, screenY)
      return id === null ? null : { id, kind: 'node' }
    },
    dispose() {
      runtime.dispose()
    },
  }
}
