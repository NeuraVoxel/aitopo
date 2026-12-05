import type { Pose, Quat, Vec3 } from '../protocol/types.ts'

/** Column-major 4×4 transform (Three.js-compatible layout). */
export type Mat4 = Float64Array

export function identityMat4(): Mat4 {
  const m = new Float64Array(16)
  m[0] = 1
  m[5] = 1
  m[10] = 1
  m[15] = 1
  return m
}

export function mat4Translation(m: Mat4): Vec3 {
  return { x: m[12]!, y: m[13]!, z: m[14]! }
}

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w)
  if (len === 0) {
    return { x: 0, y: 0, z: 0, w: 1 }
  }
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len }
}

export function quatMultiply(a: Quat, b: Quat): Quat {
  const ax = a.x
  const ay = a.y
  const az = a.z
  const aw = a.w
  const bx = b.x
  const by = b.y
  const bz = b.z
  const bw = b.w
  return {
    x: aw * bx + ax * bw + ay * bz - az * by,
    y: aw * by - ax * bz + ay * bw + az * bx,
    z: aw * bz + ax * by - ay * bx + az * bw,
    w: aw * bw - ax * bx - ay * by - az * bz,
  }
}

export function quatRotateVec3(q: Quat, v: Vec3): Vec3 {
  const qn = quatNormalize(q)
  const ux = qn.x
  const uy = qn.y
  const uz = qn.z
  const s = qn.w

  const dot2 = 2 * (ux * v.x + uy * v.y + uz * v.z)
  const crossX = uy * v.z - uz * v.y
  const crossY = uz * v.x - ux * v.z
  const crossZ = ux * v.y - uy * v.x

  return {
    x: v.x + s * crossX * 2 + ux * dot2,
    y: v.y + s * crossY * 2 + uy * dot2,
    z: v.z + s * crossZ * 2 + uz * dot2,
  }
}

export function poseToMat4(pose: Pose): Mat4 {
  const q = quatNormalize(pose.orientation)
  const x = q.x
  const y = q.y
  const z = q.z
  const w = q.w

  const x2 = x + x
  const y2 = y + y
  const z2 = z + z
  const xx = x * x2
  const xy = x * y2
  const xz = x * z2
  const yy = y * y2
  const yz = y * z2
  const zz = z * z2
  const wx = w * x2
  const wy = w * y2
  const wz = w * z2

  const m = new Float64Array(16)
  m[0] = 1 - (yy + zz)
  m[1] = xy + wz
  m[2] = xz - wy
  m[3] = 0

  m[4] = xy - wz
  m[5] = 1 - (xx + zz)
  m[6] = yz + wx
  m[7] = 0

  m[8] = xz + wy
  m[9] = yz - wx
  m[10] = 1 - (xx + yy)
  m[11] = 0

  m[12] = pose.position.x
  m[13] = pose.position.y
  m[14] = pose.position.z
  m[15] = 1
  return m
}

export function multiplyMat4(a: Mat4, b: Mat4): Mat4 {
  const out = new Float64Array(16)
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4]!
    const b1 = b[col * 4 + 1]!
    const b2 = b[col * 4 + 2]!
    const b3 = b[col * 4 + 3]!
    out[col * 4] = a[0]! * b0 + a[4]! * b1 + a[8]! * b2 + a[12]! * b3
    out[col * 4 + 1] = a[1]! * b0 + a[5]! * b1 + a[9]! * b2 + a[13]! * b3
    out[col * 4 + 2] = a[2]! * b0 + a[6]! * b1 + a[10]! * b2 + a[14]! * b3
    out[col * 4 + 3] = a[3]! * b0 + a[7]! * b1 + a[11]! * b2 + a[15]! * b3
  }
  return out
}

export function mat4ToPose(m: Mat4): Pose {
  const position = mat4Translation(m)

  const m00 = m[0]!
  const m01 = m[1]!
  const m02 = m[2]!
  const m10 = m[4]!
  const m11 = m[5]!
  const m12 = m[6]!
  const m20 = m[8]!
  const m21 = m[9]!
  const m22 = m[10]!

  const trace = m00 + m11 + m22
  let x: number
  let y: number
  let z: number
  let w: number

  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2
    w = 0.25 * s
    x = (m21 - m12) / s
    y = (m02 - m20) / s
    z = (m10 - m01) / s
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2
    w = (m21 - m12) / s
    x = 0.25 * s
    y = (m01 + m10) / s
    z = (m02 + m20) / s
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2
    w = (m02 - m20) / s
    x = (m01 + m10) / s
    y = 0.25 * s
    z = (m12 + m21) / s
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2
    w = (m10 - m01) / s
    x = (m02 + m20) / s
    y = (m12 + m21) / s
    z = 0.25 * s
  }

  return {
    position,
    orientation: quatNormalize({ x, y, z, w }),
  }
}

export function composePoses(parent: Pose, local: Pose): Pose {
  const rotated = quatRotateVec3(parent.orientation, local.position)
  return {
    position: {
      x: parent.position.x + rotated.x,
      y: parent.position.y + rotated.y,
      z: parent.position.z + rotated.z,
    },
    orientation: quatMultiply(parent.orientation, local.orientation),
  }
}