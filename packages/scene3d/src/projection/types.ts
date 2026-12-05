import type { ScenePatchOp } from '../protocol/patch.ts'

export interface MessageEvent {
  readonly topic: string
  readonly schemaName: string
  readonly receiveTime: number
  readonly message: unknown
}

export interface MessageProjection {
  project(msg: MessageEvent): readonly ScenePatchOp[]
}