/**
 * Renderer exports.
 */

export {
  Canvas2DRenderer,
  type Canvas2DRendererOptions,
  type EdgeArrowPaint,
  type EdgePaintView,
  type FrameDirty,
  type GroupPaintView,
  type NodePaintView,
  type OverlayRotation,
  type PathLabelPaint,
  type PathPaintView,
  type Renderer,
  type ViewportState,
} from './canvas2d.ts'

export {
  DEBUG_BOUNDS_COLORS,
  type DebugAabbPart,
  type DebugElementBounds,
  type DebugOrientedPart,
} from './debug-bounds.ts'

// WebGL lives under `./webgl` — import that path (or package export `./webgl`)
// so the default entry does not require the optional `three` peer.
