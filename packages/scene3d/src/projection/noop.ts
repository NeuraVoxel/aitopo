import type { ScenePatchOp } from '../protocol/patch.ts'
import type { MessageEvent, MessageProjection } from './types.ts'

export class NoopMessageProjection implements MessageProjection {
  project(_msg: MessageEvent): readonly ScenePatchOp[] {
    return []
  }
}