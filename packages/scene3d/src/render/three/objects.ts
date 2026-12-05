import {
  AxesHelper,
  BoxGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import type { Pose } from '../../protocol/types.ts'

const DEFAULT_COLOR = 0x3d7ec9

export function createAxesObject(): unknown {
  return new AxesHelper(1)
}

export function createPrimitiveMesh(spec: {
  primitive: 'box' | 'sphere'
  size?: readonly [number, number, number]
  radius?: number
}): unknown {
  const geometry =
    spec.primitive === 'sphere'
      ? new SphereGeometry(spec.radius ?? 0.5, 24, 16)
      : new BoxGeometry(...(spec.size ?? [1, 1, 1]))
  return new Mesh(geometry, new MeshStandardMaterial({ color: DEFAULT_COLOR, roughness: 0.55, metalness: 0.04 }))
}

export function createInstancesObject(spec: {
  primitive: 'box' | 'sphere'
  poses: readonly Pose[]
}): unknown | null {
  if (spec.poses.length === 0) return null
  const geometry = spec.primitive === 'sphere' ? new SphereGeometry(0.5, 20, 12) : new BoxGeometry(1, 1, 1)
  const mesh = new InstancedMesh(
    geometry,
    new MeshStandardMaterial({ color: DEFAULT_COLOR, roughness: 0.55, metalness: 0.04 }),
    spec.poses.length,
  )
  writeInstanceMatrices(mesh, spec.poses)
  return mesh
}

/** Local instance poses. Returns false when `object` is not an instanced mesh of the same count. */
export function writeInstanceMatrices(object: unknown, poses: readonly Pose[]): boolean {
  if (!(object instanceof InstancedMesh) || object.count !== poses.length) return false
  const matrix = new Matrix4()
  const position = new Vector3()
  const quaternion = new Quaternion()
  const scale = new Vector3(1, 1, 1)
  for (let index = 0; index < poses.length; index++) {
    const pose = poses[index]!
    position.set(pose.position.x, pose.position.y, pose.position.z)
    quaternion.set(pose.orientation.x, pose.orientation.y, pose.orientation.z, pose.orientation.w).normalize()
    matrix.compose(position, quaternion, scale)
    object.setMatrixAt(index, matrix)
  }
  object.instanceMatrix.needsUpdate = true
  object.computeBoundingSphere()
  return true
}

export function addToScene(scene: unknown, object: unknown): void {
  const child = asObject3D(object)
  if (!child) return
  const parent = asObject3D(scene)
  if (parent) {
    parent.add(child)
    return
  }
  const duck = scene as { add?: (child: unknown) => void }
  if (typeof duck.add === 'function') duck.add(child)
}

export function placeObject(object: unknown, pose: Pose): void {
  const obj = asObject3D(object)
  if (!obj) return
  obj.position.set(pose.position.x, pose.position.y, pose.position.z)
  obj.quaternion.set(pose.orientation.x, pose.orientation.y, pose.orientation.z, pose.orientation.w).normalize()
  obj.updateMatrix()
}

export function setObjectVisible(object: unknown, visible: boolean): void {
  const obj = asObject3D(object)
  if (!obj) return
  obj.visible = visible
}

export function tagObject(object: unknown, entityId: string): void {
  const obj = asObject3D(object)
  if (!obj) return
  obj.name = entityId
}

export function disposeObject(object: unknown): void {
  const root = asObject3D(object)
  if (!root) return
  root.removeFromParent()
  root.traverse((child) => {
    const withGeo = child as Object3D & {
      geometry?: { dispose(): void }
      material?: { dispose(): void } | Array<{ dispose(): void }>
    }
    withGeo.geometry?.dispose()
    const material = withGeo.material
    if (Array.isArray(material)) {
      for (const entry of material) entry.dispose()
    } else {
      material?.dispose()
    }
  })
}

function asObject3D(value: unknown): Object3D | null {
  return value instanceof Object3D ? value : null
}
