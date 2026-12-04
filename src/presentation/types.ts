/**
 * Shared presentation types for RenderMode Presenters.
 *
 * Full paint context / HitResult wiring lands in later Chunks; this module
 * only pins the registry vocabulary.
 */

/** Network presentation dimension. */
export type RenderMode = '2d' | '3d'

/** Geometric base kinds that always have a default Presenter slot. */
export type BaseKind = 'node' | 'edge' | 'group'

/**
 * Maps a validated element (+ view) into paint calls or 3D object updates.
 * Stub surface for registry wiring; Task 4+/Chunk 3 fills paint contracts.
 */
export interface Presenter {
  paint(ctx: unknown, element: unknown, view: unknown): void
}

/** Optional picking result shape (reserved for HitAdapter work). */
export interface HitResult {
  readonly id: string
  readonly kind?: string
}

/** Info passed to {@link PresentationRegistry} when resolve falls to placeholder. */
export interface MissingPresenterInfo {
  readonly mode: RenderMode
  readonly kind: string | undefined
  readonly baseKind: BaseKind
}
