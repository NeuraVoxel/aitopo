/**
 * Factory for {@link WebGLRenderer}. Hosts pass this as
 * `NetworkOptions.createWebGLRenderer` so `Network` never statically imports three.
 */

import type { Renderer } from '../canvas2d.ts'
import { WebGLRenderer, type WebGLRendererOptions } from './webgl-renderer.ts'

export type CreateWebGLRenderer = (canvases: {
  readonly root: HTMLCanvasElement
  readonly overlay: HTMLCanvasElement
  readonly debugPaintRects: boolean
}) => Renderer

/**
 * Build a WebGL (three.js) root renderer with Canvas2D overlay chrome.
 * @param canvases - mounted root/overlay canvases.
 */
export function createWebGLRenderer(canvases: {
  readonly root: HTMLCanvasElement
  readonly overlay: HTMLCanvasElement
  readonly debugPaintRects: boolean
}): Renderer {
  const options: WebGLRendererOptions = {
    root: canvases.root,
    overlay: canvases.overlay,
    ...(canvases.debugPaintRects ? { debugPaintRects: true } : {}),
  }
  return new WebGLRenderer(options)
}
