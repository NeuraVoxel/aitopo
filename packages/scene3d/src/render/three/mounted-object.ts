import type { Pose } from '../../protocol/types.ts'
import type { ThreeGpu } from './gpu.ts'
import { addToScene, disposeObject, placeObject, setObjectVisible, tagObject } from './objects.ts'

/** One scene object owned by a renderable. Dispose releases GPU resources. */
export class MountedObject {
  private object: unknown | null = null
  private gpu: ThreeGpu | null = null
  private disposed = false

  constructor(private readonly entityId: string) {}

  get current(): unknown | null {
    return this.object
  }

  get isDisposed(): boolean {
    return this.disposed
  }

  replace(gpu: ThreeGpu, object: unknown, pose: Pose, visible: boolean): void {
    if (this.disposed) {
      disposeObject(object)
      return
    }
    this.detach()
    this.gpu = gpu
    this.object = object
    tagObject(object, this.entityId)
    addToScene(gpu.scene, object)
    placeObject(object, pose)
    setObjectVisible(object, visible)
    gpu.registerPickObject(this.entityId, object)
  }

  update(pose: Pose, visible: boolean): void {
    if (!this.object || this.disposed) return
    placeObject(this.object, pose)
    setObjectVisible(this.object, visible)
  }

  detach(): void {
    const gpu = this.gpu
    const object = this.object
    this.object = null
    if (!object) return
    gpu?.unregisterPickObject(this.entityId)
    disposeObject(object)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.detach()
  }
}
