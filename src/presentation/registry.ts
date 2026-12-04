/**
 * Kind → Presenter table (mode-scoped transitional slots + kind-primary slots).
 *
 * Resolve order:
 * 1. kind-primary business override
 * 2. mode-scoped business override (transitional)
 * 3. kind-primary geometric default by baseKind
 * 4. mode-scoped geometric default by baseKind (transitional)
 * 5. shared placeholder (+ optional {@link PresentationRegistryOptions.onMissing})
 *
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
 * Presentation registry: geometric defaults + business kind overrides.
 * Prefer {@link registerByKind} / {@link setDefaultByKind} for dual-mode WebGL.
 */
export class PresentationRegistry {
  private readonly defaults = new Map<string, Presenter>()
  private readonly overrides = new Map<string, Presenter>()
  private readonly kindDefaults = new Map<BaseKind, Presenter>()
  private readonly kindOverrides = new Map<string, Presenter>()
  private readonly onMissing: PresentationRegistryOptions['onMissing']

  constructor(opts?: PresentationRegistryOptions) {
    this.onMissing = opts?.onMissing
  }

  /** Install / replace the geometric default Presenter for a base kind (mode-scoped). */
  setDefault(mode: RenderMode, baseKind: BaseKind, presenter: Presenter): void {
    this.defaults.set(defaultSlotKey(mode, baseKind), presenter)
  }

  /** Kind-primary geometric default (shared across ortho / perspective). */
  setDefaultByKind(baseKind: BaseKind, presenter: Presenter): void {
    this.kindDefaults.set(baseKind, presenter)
  }

  /** Register a business override for a semantic kind under a mode (transitional). */
  register(mode: RenderMode, kind: string, presenter: Presenter): void {
    this.overrides.set(overrideSlotKey(mode, kind), presenter)
  }

  /** Kind-primary business override (preferred for dual-mode / WebGLRuntime). */
  registerByKind(kind: string, presenter: Presenter): void {
    this.kindOverrides.set(kind, presenter)
  }

  /**
   * Remove a mode-scoped business override (e.g. `install*` disposer).
   * No-op when the kind was never registered.
   */
  unregister(mode: RenderMode, kind: string): void {
    this.overrides.delete(overrideSlotKey(mode, kind))
  }

  /** Remove a kind-primary business override. */
  unregisterByKind(kind: string): void {
    this.kindOverrides.delete(kind)
  }

  /**
   * Soft resolve: kind-primary override → mode override → kind default →
   * mode default → placeholder.
   */
  resolve(
    mode: RenderMode,
    kind: string | undefined,
    baseKind: BaseKind,
  ): Presenter {
    if (kind !== undefined) {
      const byKind = this.kindOverrides.get(kind)
      if (byKind !== undefined) return byKind
      const override = this.overrides.get(overrideSlotKey(mode, kind))
      if (override !== undefined) return override
    }

    const kindDefault = this.kindDefaults.get(baseKind)
    if (kindDefault !== undefined) return kindDefault

    const fallback = this.defaults.get(defaultSlotKey(mode, baseKind))
    if (fallback !== undefined) return fallback

    this.onMissing?.({ mode, kind, baseKind })
    return PLACEHOLDER_PRESENTER
  }
}
