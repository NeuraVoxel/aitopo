import type { Network } from '../../src/network/index.ts'
import type { GraphDocument } from '../../src/protocol/types.ts'

export type DemoSampleGroupId =
  | 'elements'
  | 'webgl'
  | 'agents'
  | 'dsh'
  | 'flows'
  | 'adas'
  | 'business'

export type DemoPaintBackend = 'canvas2d' | 'webgl'

export interface DemoSample {
  readonly id: string
  readonly title: string
  readonly group: DemoSampleGroupId
  readonly description: string
  /** When true, nav shows disabled; load is a no-op with status message. */
  readonly reserved?: boolean
  readonly defaultLayout?: 'grid' | 'flow'
  readonly document: GraphDocument
  /**
   * Paint host for this sample. Default `canvas2d`.
   * `webgl` mounts WebGLRuntime + WebGLRenderer and shows projection chrome.
   */
  readonly paintBackend?: DemoPaintBackend
  /**
   * Optional mount hook (e.g. `installAdas`). Return a disposer for unmount.
   */
  readonly onMountNetwork?: (network: Network) => (() => void) | void
  /**
   * Live sample kind: the static `document` is a pre-load placeholder and the
   * host renders a data source bar that replaces it with fetched content.
   */
  readonly live?: 'dsh-sessions'
  /**
   * When set, applied on sample mount for Network `expandPartialDirty`.
   * Omit to keep the engine default (`true`). Dense stress samples pass `false`.
   */
  readonly expandPartialDirty?: boolean
}
