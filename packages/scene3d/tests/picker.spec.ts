import { describe, expect, it } from 'vitest'
import { firstPickableHit } from '../src/host/picker.ts'
import type { SceneEntity, SceneLayer } from '../src/protocol/types.ts'

function entity(partial: Pick<SceneEntity, 'id'> & Partial<SceneEntity>): SceneEntity {
  return { kind: 'mesh', ...partial }
}

describe('firstPickableHit', () => {
  it('skips hidden and unpickable entities and layers', () => {
    const entities = [
      entity({ id: 'hidden', visible: false }),
      entity({ id: 'frozen', pickable: false }),
      entity({ id: 'layer-off', layerId: 'ui' }),
      entity({ id: 'layer-frozen', layerId: 'locked' }),
      entity({ id: 'ok' }),
    ]
    const layers: SceneLayer[] = [
      { id: 'ui', visible: false },
      { id: 'locked', pickable: false },
    ]
    expect(firstPickableHit(['hidden', 'frozen', 'layer-off', 'layer-frozen', 'ok'], { entities, layers })).toBe('ok')
  })

  it('returns null when every hit is rejected', () => {
    expect(firstPickableHit(['a'], { entities: [entity({ id: 'a', pickable: false })] })).toBeNull()
  })
})
