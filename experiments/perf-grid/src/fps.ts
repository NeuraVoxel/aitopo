/** Shared rAF FPS sampler — same cadence idea as aitopo Network viewStats HUD. */

export type FpsHandle = {
  readonly stop: () => void
}

/**
 * Drive a continuous FPS readout (~1 Hz refresh of the average over the window).
 * Works for aitopo / twaver / Leafer alike (display refresh, not paint-only).
 */
export function startFps(onUpdate: (fps: number) => void): FpsHandle {
  let frameCount = 0
  let windowStart = 0
  let raf = 0
  let stopped = false

  const tick = (now: number): void => {
    if (stopped) return
    if (windowStart === 0) windowStart = now
    frameCount += 1
    const elapsed = now - windowStart
    if (elapsed >= 1000) {
      onUpdate(Math.round((frameCount * 1000) / elapsed))
      frameCount = 0
      windowStart = now
    }
    raf = requestAnimationFrame(tick)
  }

  raf = requestAnimationFrame(tick)
  return {
    stop() {
      stopped = true
      cancelAnimationFrame(raf)
    },
  }
}
