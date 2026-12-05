import { describe, expect, it } from 'vitest'
import { SCENE3D_PACKAGE } from '../src/index.ts'

describe('scene3d package', () => {
  it('exports package id', () => {
    expect(SCENE3D_PACKAGE).toBe('@neuravoxel/aitopo-scene3d')
  })
})