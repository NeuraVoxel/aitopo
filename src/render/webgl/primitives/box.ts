/**
 * Box mesh primitive for WebGL geometric Presenters / SceneSync.
 */

import type { RuntimeMesh, ThreeModule } from '../runtime/types.ts'

export const AITOPO_ID_KEY = 'aitopoId'
export const AITOPO_KIND_KEY = 'aitopoKind'

/**
 * Create a unit box mesh tagged with document id (scaled later by SceneSync).
 */
export function createBoxMesh(
  THREE: ThreeModule,
  id: string,
  color = 0xffffff,
): RuntimeMesh {
  const geom = new THREE.BoxGeometry(1, 1, 1)
  const mat = new THREE.MeshLambertMaterial({ color })
  const mesh = new THREE.Mesh(geom, mat)
  mesh.userData[AITOPO_ID_KEY] = id
  mesh.userData[AITOPO_KIND_KEY] = 'node'
  return mesh
}
