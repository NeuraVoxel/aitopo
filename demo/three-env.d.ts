/**
 * Minimal ambient typings for the optional `three` peer.
 * Full `@types/three` is preferred when installable; this shim unblocks
 * engine typecheck without pulling heavy transitive type deps.
 */
declare module 'three' {
  export class Vector2 {
    constructor(x?: number, y?: number)
    set(x: number, y: number): this
  }

  export class Vector3 {
    constructor(x?: number, y?: number, z?: number)
    set(x: number, y: number, z: number): this
  }

  export class Raycaster {
    setFromCamera(coords: Vector2, camera: Camera): void
    intersectObjects(
      objects: Object3D[],
      recursive?: boolean,
    ): Array<{ object: Object3D }>
  }

  export class Scene {
    readonly children: Object3D[]
    add(...objects: Object3D[]): this
    remove(...objects: Object3D[]): this
  }

  export class Object3D {
    readonly position: Vector3
    readonly rotation: { set(x: number, y: number, z: number): void }
    readonly scale: Vector3
    readonly userData: Record<string, unknown>
    visible: boolean
    readonly up: Vector3
    parent: Object3D | null
    lookAt(x: number, y: number, z: number): void
  }

  export class Camera extends Object3D {
    aspect: number
    updateProjectionMatrix(): void
  }

  export class PerspectiveCamera extends Camera {
    fov: number
    constructor(fov?: number, aspect?: number, near?: number, far?: number)
  }

  export class OrthographicCamera extends Camera {
    left: number
    right: number
    top: number
    bottom: number
    constructor(
      left?: number,
      right?: number,
      top?: number,
      bottom?: number,
      near?: number,
      far?: number,
    )
  }

  export class Light extends Object3D {}

  export class AmbientLight extends Light {
    constructor(color?: number | string, intensity?: number)
  }

  export class DirectionalLight extends Light {
    constructor(color?: number | string, intensity?: number)
  }

  export class BufferAttribute {
    readonly array: ArrayLike<number>
    readonly count: number
    needsUpdate: boolean
    constructor(array: ArrayLike<number>, itemSize: number)
  }

  export class BufferGeometry {
    setAttribute(name: string, attribute: BufferAttribute): this
    getAttribute(name: string): BufferAttribute | undefined
    setFromPoints(points: Vector3[]): this
    dispose(): void
  }

  export class Material {
    dispose(): void
    transparent: boolean
    opacity: number
  }

  export class MeshLambertMaterial extends Material {
    constructor(params?: {
      color?: number | string
      transparent?: boolean
      opacity?: number
    })
    readonly color: { set(color: number | string): void }
  }

  export class LineBasicMaterial extends Material {
    constructor(params?: { color?: number | string })
  }

  export class BoxGeometry extends BufferGeometry {
    constructor(width?: number, height?: number, depth?: number)
  }

  export class Mesh extends Object3D {
    geometry: BufferGeometry
    material: Material | Material[]
    constructor(geometry?: BufferGeometry, material?: Material | Material[])
  }

  export class Line extends Object3D {
    geometry: BufferGeometry
    material: Material | Material[]
    constructor(geometry?: BufferGeometry, material?: Material | Material[])
  }

  export class WebGLRenderer {
    constructor(params?: {
      canvas?: HTMLCanvasElement
      antialias?: boolean
      alpha?: boolean
    })
    setSize(width: number, height: number, updateStyle?: boolean): void
    setClearColor(color: number | string, alpha?: number): void
    render(scene: Scene, camera: Camera): void
    dispose(): void
  }
}
