import type { Renderer } from './types.ts'

export class NullRenderer implements Renderer {
  mountCount = 0
  resizeCount = 0
  beginFrameCount = 0
  endFrameCount = 0
  disposeCount = 0

  mount(_el: HTMLElement): void {
    this.mountCount += 1
  }

  resize(_width: number, _height: number): void {
    this.resizeCount += 1
  }

  beginFrame(): void {
    this.beginFrameCount += 1
  }

  endFrame(): void {
    this.endFrameCount += 1
  }

  dispose(): void {
    this.disposeCount += 1
  }
}