/**
 * Physical zoom viewport (world ↔ screen).
 */

import type { Point, Rect } from '../geom.ts'
import type { GraphViewport } from '../protocol/types.ts'

/**
 * Practical unbounded floor — keeps screen↔world invertible (zoom never 0).
 * Hosts tighten via {@link Viewport.setZoomRange} or NetworkOptions.minZoom.
 */
const MIN_ZOOM = 1e-6
/**
 * Practical unbounded ceiling. Hosts tighten via {@link Viewport.setZoomRange}
 * or NetworkOptions.maxZoom.
 */
const MAX_ZOOM = 1e6

/** View size in CSS pixels. */
export interface ViewSize {
  readonly width: number
  readonly height: number
}

/** Mutable camera controller. */
export class Viewport {
  private x = 0
  private y = 0
  private zoom = 1
  private width = 1
  private height = 1
  private minZoom = MIN_ZOOM
  private maxZoom = MAX_ZOOM

  get state(): GraphViewport & ViewSize {
    return { x: this.x, y: this.y, zoom: this.zoom, width: this.width, height: this.height }
  }

  /**
   * Replace the clamp used by {@link setZoom} / {@link zoomAt} / {@link fitBounds} /
   * {@link setCamera}. Default range is effectively unrestricted
   * ({@link MIN_ZOOM}…{@link MAX_ZOOM}).
   * @param min - floor (forced &gt; 0).
   * @param max - ceiling (must be ≥ min).
   */
  setZoomRange(min: number, max: number): void {
    const lo = Number.isFinite(min) ? Math.max(MIN_ZOOM, min) : MIN_ZOOM
    const hi = Number.isFinite(max) ? Math.max(lo, max) : MAX_ZOOM
    this.minZoom = lo
    this.maxZoom = hi
    this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom)
  }

  /**
   * @param size - CSS pixel size of the stage.
   */
  setViewSize(size: ViewSize): void {
    this.width = Math.max(1, size.width)
    this.height = Math.max(1, size.height)
  }

  /**
   * @param zoom - absolute zoom factor.
   */
  setZoom(zoom: number): void {
    this.zoom = clamp(zoom, this.minZoom, this.maxZoom)
  }

  /**
   * Zoom toward a screen point.
   * @param screen - CSS pixel point relative to stage.
   * @param nextZoom - target zoom.
   */
  zoomAt(screen: Point, nextZoom: number): void {
    const before = this.screenToWorld(screen)
    this.zoom = clamp(nextZoom, this.minZoom, this.maxZoom)
    const after = this.screenToWorld(screen)
    this.x += before.x - after.x
    this.y += before.y - after.y
  }

  /**
   * @param dx - world delta x.
   * @param dy - world delta y.
   */
  panBy(dx: number, dy: number): void {
    this.x += dx
    this.y += dy
  }

  /**
   * Fit content bounds into the view with padding.
   * @param bounds - world content.
   * @param padding - CSS pixels.
   */
  fitBounds(bounds: Rect, padding = 24): void {
    const availW = Math.max(1, this.width - padding * 2)
    const availH = Math.max(1, this.height - padding * 2)
    const zoom = clamp(
      Math.min(availW / Math.max(1, bounds.width), availH / Math.max(1, bounds.height)),
      this.minZoom,
      this.maxZoom,
    )
    this.zoom = zoom
    this.x = bounds.x - (this.width / zoom - bounds.width) / 2
    this.y = bounds.y - (this.height / zoom - bounds.height) / 2
  }

  /**
   * @param screen - CSS pixel point.
   * @returns world point.
   */
  screenToWorld(screen: Point): Point {
    return {
      x: screen.x / this.zoom + this.x,
      y: screen.y / this.zoom + this.y,
    }
  }

  /**
   * @param world - world point.
   * @returns screen point.
   */
  worldToScreen(world: Point): Point {
    return {
      x: (world.x - this.x) * this.zoom,
      y: (world.y - this.y) * this.zoom,
    }
  }

  /**
   * Replace camera from a document viewport.
   * @param camera - persisted viewport.
   */
  setCamera(camera: GraphViewport): void {
    this.x = camera.x
    this.y = camera.y
    this.zoom = clamp(camera.zoom, this.minZoom, this.maxZoom)
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export { MAX_ZOOM, MIN_ZOOM }
