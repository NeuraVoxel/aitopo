export type EngineId = 'aitopo' | 'twaver' | 'leafer'

export type CreateOptions = {
  readonly rows: number
  readonly cols: number
  /** When false, create nodes only (default in the chrome checkbox). */
  readonly withLinks: boolean
}

export type CreateResult = {
  readonly nodes: number
  readonly links: number
}

export type EngineDriver = {
  readonly id: EngineId
  readonly label: string
  /** Mount into empty host. Throws if the engine cannot start. */
  mount(host: HTMLElement): void | Promise<void>
  create(opts: CreateOptions): CreateResult
  clear(): void
  destroy(): void
}
