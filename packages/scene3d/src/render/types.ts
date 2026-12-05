export interface Renderer {
  mount(el: HTMLElement): void
  resize(width: number, height: number): void
  beginFrame(): void
  endFrame(): void
  dispose(): void
}