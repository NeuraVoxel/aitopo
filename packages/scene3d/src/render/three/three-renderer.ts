import {
  AmbientLight,
  Color,
  DirectionalLight,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three'
import { DEFAULT_ORBIT_CAMERA } from '../../host/camera-orbit.ts'
import type { SceneCamera } from '../../protocol/types.ts'
import type { Renderer } from '../types.ts'
import type { ThreeGpu } from './gpu.ts'

/** Snapshot of the last `endFrame` WebGL counters (Three.js `info`). */
export interface ThreeRendererPerfSnapshot {
  readonly drawCalls: number
  readonly triangles: number
  readonly points: number
  readonly lines: number
  readonly geometries: number
  readonly textures: number
}

/**
 * WebGL adapter. Public methods take and return scene3d values only.
 * `capabilities.picking` is how SceneHost discovers orbit and raycast support.
 */
export class ThreeRenderer implements Renderer {
  readonly capabilities = { picking: true as const }
  readonly gpu: unknown
  private readonly scene: Scene
  private readonly camera: PerspectiveCamera
  private readonly raycaster = new Raycaster()
  private readonly ndc = new Vector2()
  private readonly entityToObject = new Map<string, Object3D>()
  private readonly objectToEntity = new Map<Object3D, string>()
  private readonly bag: ThreeGpu
  private gl: WebGLRenderer | null = null
  private canvas: HTMLCanvasElement | null = null
  private pendingCamera: SceneCamera | null = null
  private viewWidth = 1
  private viewHeight = 1

  constructor() {
    this.scene = new Scene()
    this.scene.background = new Color(0x101418)
    this.camera = new PerspectiveCamera(45, 1, 0.05, 2000)
    const ambient = new AmbientLight(0xffffff, 0.55)
    const sun = new DirectionalLight(0xffffff, 1.1)
    sun.position.set(5, 10, 6)
    this.scene.add(ambient, sun)
    this.raycaster.params.Line.threshold = 0.15
    this.bag = {
      scene: this.scene,
      registerPickObject: (entityId, object) => {
        this.registerPickObject(entityId, object)
      },
      unregisterPickObject: (entityId) => {
        this.unregisterPickObject(entityId)
      },
    }
    this.gpu = this.bag
    this.applyCamera(DEFAULT_ORBIT_CAMERA)
  }

  eventTarget(): HTMLElement | null {
    return this.canvas
  }

  mount(el: HTMLElement): void {
    if (this.canvas) {
      throw new Error('ThreeRenderer: already mounted')
    }
    const canvas = document.createElement('canvas')
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.touchAction = 'none'
    el.appendChild(canvas)
    try {
      this.gl = new WebGLRenderer({ canvas, antialias: true })
    } catch (cause) {
      canvas.remove()
      throw new Error('ThreeRenderer: failed to create a WebGL context', { cause })
    }
    this.canvas = canvas
    this.gl.outputColorSpace = SRGBColorSpace
    this.applySize()
    this.applyCamera(this.pendingCamera ?? DEFAULT_ORBIT_CAMERA)
  }

  resize(width: number, height: number): void {
    this.viewWidth = viewSize(width)
    this.viewHeight = viewSize(height)
    this.applySize()
    // setSize writes canvas width/height and clears the bitmap.
    this.endFrame()
  }

  beginFrame(): void {}

  endFrame(): void {
    if (!this.gl) return
    this.gl.render(this.scene, this.camera)
  }

  /**
   * Counters from the most recent `endFrame` (null until mounted).
   * Hosts that want FPS must drive a continuous paint loop themselves.
   */
  getPerfSnapshot(): ThreeRendererPerfSnapshot | null {
    if (!this.gl) return null
    const { render, memory } = this.gl.info
    return {
      drawCalls: render.calls,
      triangles: render.triangles,
      points: render.points,
      lines: render.lines,
      geometries: memory.geometries,
      textures: memory.textures,
    }
  }

  dispose(): void {
    this.entityToObject.clear()
    this.objectToEntity.clear()
    this.gl?.dispose()
    this.gl = null
    this.canvas?.remove()
    this.canvas = null
    this.scene.clear()
  }

  syncCamera(camera: SceneCamera): void {
    this.applyCamera(camera)
  }

  pickAt(x: number, y: number): readonly string[] {
    if (!this.gl || this.entityToObject.size === 0) return []
    if (!Number.isFinite(x) || !Number.isFinite(y)) return []
    this.camera.updateMatrixWorld()
    this.ndc.set((x / this.viewWidth) * 2 - 1, -(y / this.viewHeight) * 2 + 1)
    this.raycaster.setFromCamera(this.ndc, this.camera)
    const hits = this.raycaster.intersectObjects([...this.entityToObject.values()], true)
    const ids: string[] = []
    for (const hit of hits) {
      const id = this.entityForObject(hit.object)
      if (id !== undefined && !ids.includes(id)) ids.push(id)
    }
    return ids
  }

  private registerPickObject(entityId: string, object: unknown): void {
    if (!(object instanceof Object3D)) return
    this.unregisterPickObject(entityId)
    this.entityToObject.set(entityId, object)
    this.objectToEntity.set(object, entityId)
  }

  private unregisterPickObject(entityId: string): void {
    const existing = this.entityToObject.get(entityId)
    if (!existing) return
    this.entityToObject.delete(entityId)
    this.objectToEntity.delete(existing)
  }

  private entityForObject(object: Object3D): string | undefined {
    let current: Object3D | null = object
    while (current) {
      const id = this.objectToEntity.get(current)
      if (id !== undefined) return id
      current = current.parent
    }
    return undefined
  }

  private applyCamera(camera: SceneCamera): void {
    this.pendingCamera = camera
    this.camera.position.set(camera.position.x, camera.position.y, camera.position.z)
    const up = camera.up ?? { x: 0, y: 1, z: 0 }
    this.camera.up.set(up.x, up.y, up.z)
    this.camera.lookAt(camera.target.x, camera.target.y, camera.target.z)
    this.camera.updateMatrixWorld()
  }

  private applySize(): void {
    if (!this.gl) return
    this.gl.setPixelRatio(pixelRatio())
    this.gl.setSize(this.viewWidth, this.viewHeight, false)
    this.camera.aspect = this.viewWidth / this.viewHeight
    this.camera.updateProjectionMatrix()
  }
}

function viewSize(value: number): number {
  if (!Number.isFinite(value) || value < 1) return 1
  return Math.floor(value)
}

function pixelRatio(): number {
  if (typeof window === 'undefined') return 1
  const ratio = window.devicePixelRatio
  return typeof ratio === 'number' && ratio > 0 ? ratio : 1
}
