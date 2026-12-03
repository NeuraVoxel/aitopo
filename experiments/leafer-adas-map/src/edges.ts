/**
 * Spike-only successor edges matching Map `kind: 'successor'` + `route: 'straight'` + `arrowTo`.
 * Anchors are box centers; shafts stop on the box rim (approx radial inset).
 */
import { Group, Path } from 'leafer-ui'
import { BRAND, TRAJECTORY } from './palette.ts'
import type { Pt } from './geometry.ts'

export type EdgeStyle = {
  readonly stroke: string
  readonly strokeWidth: number
  readonly opacity?: number
  readonly dashPattern?: number[]
  readonly arrowSize?: number
}

/** Map SD links: medium asphalt dashed. */
export const SD_LINK_STYLE: EdgeStyle = {
  stroke: BRAND.mediumAsphalt,
  strokeWidth: 1.25,
  opacity: 0.55,
  dashPattern: [4, 4],
  arrowSize: 9,
}

/** Map HD lane successors: ego trajectory cyan. */
export const HD_SUCC_STYLE: EdgeStyle = {
  stroke: TRAJECTORY.ego,
  strokeWidth: 1.75,
  opacity: 0.75,
  arrowSize: 10,
}

function rimPoint(center: Pt, toward: Pt, half: number): Pt {
  const dx = toward.x - center.x
  const dy = toward.y - center.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-6) return { ...center }
  const t = Math.min(half, len * 0.45)
  return { x: center.x + (dx / len) * t, y: center.y + (dy / len) * t }
}

function arrowHead(tip: Pt, from: Pt, size: number, stroke: string): Path {
  const dx = tip.x - from.x
  const dy = tip.y - from.y
  const len = Math.hypot(dx, dy)
  const ux = len < 1e-6 ? 1 : dx / len
  const uy = len < 1e-6 ? 0 : dy / len
  const px = -uy
  const py = ux
  const half = size * 0.45
  const backX = tip.x - ux * size
  const backY = tip.y - uy * size
  return new Path({
    path: `M ${tip.x} ${tip.y} L ${backX + px * half} ${backY + py * half} L ${backX - px * half} ${backY - py * half} Z`,
    fill: stroke,
    stroke,
    strokeWidth: 1,
    hittable: false,
  })
}

/**
 * Straight successor edge between two box centers.
 * `fromHalf` / `toHalf` ≈ min(w,h)/2 of the endpoint boxes.
 */
export function successorEdge(args: {
  readonly from: Pt
  readonly to: Pt
  readonly fromHalf: number
  readonly toHalf: number
  readonly style: EdgeStyle
}): { readonly group: Group; readonly shaft: Path } {
  const style = args.style
  const arrowSize = style.arrowSize ?? 9
  const start = rimPoint(args.from, args.to, args.fromHalf)
  const endRim = rimPoint(args.to, args.from, args.toHalf)
  const dx = endRim.x - start.x
  const dy = endRim.y - start.y
  const len = Math.hypot(dx, dy)
  const ux = len < 1e-6 ? 1 : dx / len
  const uy = len < 1e-6 ? 0 : dy / len
  // Pull tip back so the filled arrow sits on the target rim.
  const tip: Pt = {
    x: endRim.x,
    y: endRim.y,
  }
  const shaftEnd: Pt = {
    x: tip.x - ux * arrowSize * 0.85,
    y: tip.y - uy * arrowSize * 0.85,
  }

  const group = new Group({ hittable: true })
  const shaft = new Path({
    path: `M ${start.x} ${start.y} L ${shaftEnd.x} ${shaftEnd.y}`,
    stroke: style.stroke,
    strokeWidth: style.strokeWidth,
    opacity: style.opacity ?? 1,
    dashPattern: style.dashPattern,
    strokeCap: 'round',
  })
  group.add(shaft)
  group.add(arrowHead(tip, start, arrowSize, style.stroke))
  return { group, shaft }
}
