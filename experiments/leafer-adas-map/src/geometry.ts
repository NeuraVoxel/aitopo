/**
 * Throwaway copy of ADAS Map corridor math (mirrors demo/samples/adas/map.ts).
 * Keep in sync by eye only — do not import from demo/ into a Leafer package long-term.
 */

export type Pt = { readonly x: number; readonly y: number }

export const TITLE_BAND = 44
export const Y_SOUTH = 680
export const Y_NORTH = TITLE_BAND + 28
export const SPINE_X0 = 200
export const S_AMP = 78
export const SPINE_SAMPLES = 28
export const LANE_W = 40
export const ROAD_HALF = 22

export const T_J1 = 0.28
export const T_J2 = 0.55
export const T_J3 = 0.82
export const T_BLOCK = 0.12
export const T_WALK0 = 0.4
export const T_WALK1 = 0.5
export const T_EGO = 0.08

export const SD_OX = 24
export const HD_OX = 500
export const OY = 16

function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

function unit(v: Pt): Pt {
  const len = Math.hypot(v.x, v.y) || 1
  return { x: v.x / len, y: v.y / len }
}

export function spineAt(t: number): Pt {
  const u = clamp01(t)
  return {
    x: SPINE_X0 + S_AMP * Math.sin(2 * Math.PI * u),
    y: Y_SOUTH + (Y_NORTH - Y_SOUTH) * u,
  }
}

export function frameAt(t: number): { readonly point: Pt; readonly tangent: Pt; readonly left: Pt } {
  const eps = 1e-3
  const a = spineAt(t - eps)
  const b = spineAt(t + eps)
  const tangent = unit({ x: b.x - a.x, y: b.y - a.y })
  const left = unit({ x: tangent.y, y: -tangent.x })
  return { point: spineAt(t), tangent, left }
}

export function headingDeg(tangent: Pt): number {
  const deg = Math.atan2(tangent.x, -tangent.y) * (180 / Math.PI)
  const wrapped = ((deg % 360) + 360) % 360
  return Math.round(wrapped * 100) / 100
}

export function sampleSpine(count: number, t0 = 0, t1 = 1): Pt[] {
  const n = Math.max(2, count)
  const out: Pt[] = []
  for (let i = 0; i < n; i += 1) {
    const t = t0 + (t1 - t0) * (i / (n - 1))
    out.push(spineAt(t))
  }
  return out
}

export function offsetPolyline(points: readonly Pt[], distance: number): Pt[] {
  if (points.length < 2) return [...points]
  return points.map((point, i) => {
    const prev = points[Math.max(0, i - 1)]!
    const next = points[Math.min(points.length - 1, i + 1)]!
    const tangent = unit({ x: next.x - prev.x, y: next.y - prev.y })
    const left = unit({ x: tangent.y, y: -tangent.x })
    return { x: point.x + left.x * distance, y: point.y + left.y * distance }
  })
}

export function ribbonPolygon(centerline: readonly Pt[], halfWidth: number): Pt[] {
  const left = offsetPolyline(centerline, halfWidth)
  const right = offsetPolyline(centerline, -halfWidth)
  return [...left, ...right.slice().reverse()]
}

export function translatePoints(ox: number, oy: number, points: readonly Pt[]): Pt[] {
  return points.map(p => ({ x: ox + p.x, y: oy + p.y }))
}

export function armPoints(center: Pt, dir: 'e' | 'w' | 'n' | 's', length: number, samples = 8): Pt[] {
  const dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0
  const dy = dir === 's' ? 1 : dir === 'n' ? -1 : 0
  const out: Pt[] = []
  for (let i = 0; i < samples; i += 1) {
    const u = i / (samples - 1)
    out.push({ x: center.x + dx * length * u, y: center.y + dy * length * u })
  }
  return out
}

/** SVG path from polyline (`M` + `L`…, optional `Z`). */
export function pointsToPath(points: readonly Pt[], closed = false): string {
  if (points.length === 0) return ''
  const [first, ...rest] = points
  let d = `M ${first!.x} ${first!.y}`
  for (const p of rest) d += ` L ${p.x} ${p.y}`
  if (closed) d += ' Z'
  return d
}
