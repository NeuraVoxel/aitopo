import type { SceneCamera } from '../protocol/types.ts'

export interface RendererCapabilities {
  /** When true, SceneHost attaches orbit drag, wheel zoom, and hover/click picking. */
  readonly picking?: boolean
}

export interface Renderer {
  mount(el: HTMLElement): void
  resize(width: number, height: number): void
  beginFrame(): void
  endFrame(): void
  dispose(): void
  readonly capabilities?: RendererCapabilities
  /** Adapter-private bag. Extensions narrow it; callers treat it as opaque. */
  readonly gpu?: unknown
  /** Canvas that should receive pointer events. Null until `mount` succeeds. */
  eventTarget?(): HTMLElement | null
  /** Apply a serializable orbit snapshot. No-op until the adapter can show it. */
  syncCamera?(camera: SceneCamera): void
  /**
   * Raycast in element-local CSS pixels.
   * Returns nearest registered entity ids first, before visibility filtering.
   */
  pickAt?(x: number, y: number): readonly string[]
}
