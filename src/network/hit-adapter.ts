/**
 * Screen hit backends for RenderMode `'2d'` / `'3d'`.
 * Edit interactions consume document ids only — never engine-specific meshes.
 */

/** Result of a screen hit (document element). */
export interface HitAdapterResult {
  readonly id: string
  readonly kind: string
}

/** Pluggable pick path (Canvas AABB vs WebGL raycast). */
export interface HitAdapter {
  hitTestScreen(screenX: number, screenY: number): HitAdapterResult | null
}
