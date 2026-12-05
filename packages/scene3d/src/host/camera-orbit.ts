import type { SceneCamera, Vec3 } from '../protocol/types.ts'

/**
 * Y-up orbit around `target`. Azimuth is `atan2(offset.x, offset.z)`;
 * elevation is the angle above the target's horizontal plane.
 * Drag +x decreases azimuth; drag up (negative dy) raises elevation.
 * Wheel `deltaY` > 0 increases radius.
 */

const ROTATE_SPEED = 0.005
const ZOOM_SPEED = 0.0015
const MIN_RADIUS = 0.05
const MIN_ELEVATION = -Math.PI / 2 + 0.01
const MAX_ELEVATION = Math.PI / 2 - 0.01

export const DEFAULT_ORBIT_CAMERA: SceneCamera = {
  mode: 'orbit',
  target: { x: 0, y: 0, z: 0 },
  position: { x: 0, y: 0, z: 5 },
  up: { x: 0, y: 1, z: 0 },
}

export interface OrbitState {
  readonly target: Vec3
  readonly position: Vec3
  readonly up?: Vec3
}

export function createOrbitState(camera: {
  readonly target: Vec3
  readonly position: Vec3
  readonly up?: Vec3
}): OrbitState {
  const state: OrbitState = {
    target: copyVec3(camera.target),
    position: copyVec3(camera.position),
  }
  if (camera.up) {
    return { ...state, up: copyVec3(camera.up) }
  }
  return state
}

export function orbitDrag(state: OrbitState, delta: { dx: number; dy: number }): SceneCamera {
  const spherical = decompose(state)
  if (!Number.isFinite(delta.dx) || !Number.isFinite(delta.dy) || spherical.radius <= 0) {
    return toCamera(state, spherical.radius, spherical.azimuth, spherical.elevation)
  }
  const azimuth = spherical.azimuth - delta.dx * ROTATE_SPEED
  const elevation = clamp(spherical.elevation - delta.dy * ROTATE_SPEED, MIN_ELEVATION, MAX_ELEVATION)
  return toCamera(state, spherical.radius, azimuth, elevation)
}

export function orbitZoom(state: OrbitState, deltaY: number): SceneCamera {
  const spherical = decompose(state)
  if (!Number.isFinite(deltaY)) {
    return toCamera(state, spherical.radius, spherical.azimuth, spherical.elevation)
  }
  const radius = Math.max(MIN_RADIUS, spherical.radius * Math.exp(deltaY * ZOOM_SPEED))
  return toCamera(state, radius, spherical.azimuth, spherical.elevation)
}

function decompose(state: OrbitState): { radius: number; azimuth: number; elevation: number } {
  const x = state.position.x - state.target.x
  const y = state.position.y - state.target.y
  const z = state.position.z - state.target.z
  const radius = Math.hypot(x, y, z)
  if (radius < 1e-8) {
    return { radius: 0, azimuth: 0, elevation: 0 }
  }
  return {
    radius,
    azimuth: Math.atan2(x, z),
    elevation: Math.asin(clamp(y / radius, -1, 1)),
  }
}

function toCamera(state: OrbitState, radius: number, azimuth: number, elevation: number): SceneCamera {
  const horizontal = Math.cos(elevation)
  const camera: SceneCamera = {
    mode: 'orbit',
    target: copyVec3(state.target),
    position: {
      x: state.target.x + radius * horizontal * Math.sin(azimuth),
      y: state.target.y + radius * Math.sin(elevation),
      z: state.target.z + radius * horizontal * Math.cos(azimuth),
    },
  }
  if (state.up) {
    return { ...camera, up: copyVec3(state.up) }
  }
  return camera
}

function copyVec3(value: Vec3): Vec3 {
  return { x: value.x, y: value.y, z: value.z }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
