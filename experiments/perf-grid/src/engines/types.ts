export type EngineId = 'aitopo' | 'twaver' | 'leafer'

export type CreateResult = {
  readonly nodes: number
  readonly links: number
}

export type EngineDriver = {
  readonly id: EngineId
  readonly label: string
  /** Mount into empty host. Throws if the engine cannot start. */
  mount(host: HTMLElement): void | Promise<void>
  create(rows: number, cols: number): CreateResult
  clear(): void
  destroy(): void
}
