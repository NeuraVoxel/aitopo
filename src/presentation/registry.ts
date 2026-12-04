/**
 * Kind → Presenter table per {@link RenderMode}.
 *
 * Resolve order: business override by kind → geometric default by baseKind →
 * shared placeholder (+ optional {@link PresentationRegistryOptions.onMissing}).
 * Soft resolve never throws.
 */

import type {
  BaseKind,
  MissingPresenterInfo,
  Presenter,
  RenderMode,
} from './types.ts'

/** Constructor options for {@link PresentationRegistry}. */
export interface PresentationRegistryOptions {
  /**
   * Called when `resolve` finds neither an override nor a default.
   * Soft path still returns the shared placeholder Presenter.
   */
  readonly onMissing?: (info: MissingPresenterInfo) => void
}

/** No-op Presenter shared when resolve has no override and no default. */
const PLACEHOLDER_PRESENTER: Presenter = {
  paint() {
    /* intentional no-op */
  },
}

function defaultSlotKey(mode: RenderMode, baseKind: BaseKind): string {
  return `${mode}\0default\0${baseKind}`
}

function overrideSlotKey(mode: RenderMode, kind: string): string {
  return `${mode}\0override\0${kind}`
}

/**
 * Presentation registry: geometric defaults + business kind overrides per mode.
 */
export class PresentationRegistry {
  private readonly defaults = new Map<string, Presenter>()
  private readonly overrides = new Map<string, Presenter>()
  private readonly onMissing: PresentationRegistryOptions['onMissing']

  constructor(opts?: PresentationRegistryOptions) {
    this.onMissing = opts?.onMissing
  }

  /** Install / replace the geometric default Presenter for a base kind. */
  setDefault(mode: RenderMode, baseKind: BaseKind, presenter: Presenter): void {
    this.defaults.set(defaultSlotKey(mode, baseKind), presenter)
  }

  /** Register a business override for a semantic kind under a mode. */
  register(mode: RenderMode, kind: string, presenter: Presenter): void {
    this.overrides.set(overrideSlotKey(mode, kind), presenter)
  }

  /**
   * Remove a business override (e.g. `install*` disposer).
   * No-op when the kind was never registered.
   */
  unregister(mode: RenderMode, kind: string): void {
    this.overrides.delete(overrideSlotKey(mode, kind))
  }

  /**
   * Soft resolve: override by `kind` → default by `baseKind` → placeholder.
   * Does not throw; calls `onMissing` when falling back to the placeholder.
   */
  resolve(
    mode: RenderMode,
    kind: string | undefined,
    baseKind: BaseKind,
  ): Presenter {
    if (kind !== undefined) {
      const override = this.overrides.get(overrideSlotKey(mode, kind))
      if (override !== undefined) return override
    }

    const fallback = this.defaults.get(defaultSlotKey(mode, baseKind))
    if (fallback !== undefined) return fallback

    this.onMissing?.({ mode, kind, baseKind })
    return PLACEHOLDER_PRESENTER
  }
}
