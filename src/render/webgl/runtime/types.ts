/**
 * WebGLRuntime: dual-mode paint backend (ortho ↔ perspective).
 */

import type {
  GraphCamera3,
  GraphDocument,
  GraphPose,
} from '../../../protocol/types.ts'

/** Active camera projection for dual-mode hosts. */
export type ProjectionMode = 'ortho' | 'perspective'

/** Structural object3d surface used by SceneSync / pick (avoids `typeof import('three')`). */
export interface RuntimeObject3D {
  readonly position: { set(x: number, y: number, z: number): unknown }
  readonly rotation: { set(x: number, y: number, z: number): void }
  readonly scale: { set(x: number, y: number, z: number): unknown }
  readonly userData: Record<string, unknown>
  visible: boolean
  parent: RuntimeObject3D | null
}

export interface RuntimeMesh extends RuntimeObject3D {
  geometry: { dispose(): void }
  material: { dispose(): void } | Array<{ dispose(): void }>
}

export interface RuntimeScene {
  readonly children: RuntimeObject3D[]
  add(...objects: RuntimeObject3D[]): unknown
  remove(...objects: RuntimeObject3D[]): unknown
}

export interface RuntimeCamera extends RuntimeObject3D {
  aspect: number
  fov?: number
  left?: number
  right?: number
  top?: number
  bottom?: number
  updateProjectionMatrix(): void
  lookAt(x: number, y: number, z: number): void
  readonly up: { set(x: number, y: number, z: number): unknown }
}

/**
 * Minimal three.js module shape the Runtime accepts (real `three` or a test double).
 */
export interface ThreeModule {
  Scene: new () => RuntimeScene
  Object3D: new () => RuntimeObject3D
  Mesh: new (geometry?: unknown, material?: unknown) => RuntimeMesh
  BoxGeometry: new (width?: number, height?: number, depth?: number) => {
    dispose(): void
  }
  MeshLambertMaterial: new (params?: {
    color?: number | string
    transparent?: boolean
    opacity?: number
  }) => { dispose(): void; color: { set(color: number | string): void } }
  OrthographicCamera: new (
    left?: number,
    right?: number,
    top?: number,
    bottom?: number,
    near?: number,
    far?: number,
  ) => RuntimeCamera
  PerspectiveCamera: new (
    fov?: number,
    aspect?: number,
    near?: number,
    far?: number,
  ) => RuntimeCamera
  Camera: new () => RuntimeCamera
  Raycaster: new () => {
    setFromCamera(coords: unknown, camera: RuntimeCamera): void
    intersectObjects(
      objects: RuntimeObject3D[],
      recursive?: boolean,
    ): Array<{ object: RuntimeObject3D }>
  }
  Vector2: new (x?: number, y?: number) => { set(x: number, y: number): unknown }
  Vector3: new (x?: number, y?: number, z?: number) => unknown
  WebGLRenderer?: new (params?: unknown) => unknown
  AmbientLight?: new (...args: never[]) => unknown
  DirectionalLight?: new (...args: never[]) => unknown
  BufferGeometry?: new () => unknown
  BufferAttribute?: new (...args: never[]) => unknown
  LineBasicMaterial?: new (...args: never[]) => unknown
  Line?: new (...args: never[]) => unknown
}

/**
 * Dual-mode WebGL session: one scene graph, projection/interaction switch.
 * Mounted instead of Canvas2DRenderer when the host opts into `./webgl`.
 */
export interface WebGLRuntime {
  /** Current projection (`'ortho'` until switched). */
  getProjection(): ProjectionMode
  /** Switch orthographic ↔ perspective without remounting the scene. */
  setProjection(mode: ProjectionMode): void
  /** Session camera snapshot (mirrors optional doc.camera3). */
  getCamera3(): GraphCamera3 | undefined
  /** Replace session camera3 and apply to the active CameraRig. */
  setCamera3(camera: GraphCamera3 | undefined): void
  /** Rebuild / sync scene objects from a document. */
  syncDocument(doc: GraphDocument): void
  /** Pose-only update; preserves object identity. */
  updatePose(id: string, pose: GraphPose): void
  /** Stable scene object for Presenters / tests. */
  getObject(id: string): RuntimeObject3D | undefined
  /** Screen-space pick → document id, or null. */
  hitTestScreen(clientX: number, clientY: number): string | null
  /** Release GPU resources. */
  dispose(): void
}
