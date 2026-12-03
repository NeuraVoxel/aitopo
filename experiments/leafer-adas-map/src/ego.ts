/**
 * Spike-only ego chrome matching aitopo Map `egoAxleFrameNode`:
 * white body, rear-axle TF frame (+x/−Y red, +y/−X green), cyan heading arrow.
 */
import { Box, Ellipse, Group, Path, Text } from 'leafer-ui'
import { AGENT, BRAND, TRAJECTORY } from './palette.ts'

/** Pacifica box — same numbers as demo `bev-scale.ts`. */
export const EGO_W = 35
export const EGO_H = 80
export const REAR_AXLE = { u: 0.5, v: 0.82 } as const
/** Matches Map `data.speedMs: 16` → heading length `max(24, speed*6)`. */
export const EGO_SPEED_MS = 16

const AXLE_X_LEN = 36
const AXLE_Y_LEN = 28
const FRAME_AXIS_X = '#ff0000'
const FRAME_AXIS_Y = '#00ff00'
const HEADING_LINE_WIDTH = 1

function axleLocal(): { readonly x: number; readonly y: number } {
  return { x: EGO_W * REAR_AXLE.u, y: EGO_H * REAR_AXLE.v }
}

function axisPath(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  len: number,
  color: string,
): Group {
  const tipX = ox + dx * len
  const tipY = oy + dy * len
  const head = 8
  const half = 4.5
  const px = -dy
  const py = dx
  const shaftX = tipX - dx * head
  const shaftY = tipY - dy * head
  const g = new Group({ hittable: false })
  g.add(
    new Path({
      path: `M ${ox} ${oy} L ${shaftX} ${shaftY}`,
      stroke: color,
      strokeWidth: 2,
      strokeCap: 'round',
      strokeJoin: 'round',
      hittable: false,
    }),
  )
  g.add(
    new Path({
      path: `M ${tipX} ${tipY} L ${tipX - dx * head + px * half} ${tipY - dy * head + py * half} L ${tipX - dx * head - px * half} ${tipY - dy * head - py * half} Z`,
      fill: color,
      stroke: color,
      strokeWidth: 1,
      hittable: false,
    }),
  )
  return g
}

function headingArrow(axle: { x: number; y: number }, speedMs: number, yawDeg: number): Group {
  const len = Math.max(24, speedMs * 6)
  const tipY = axle.y - len
  const head = Math.max(5, len * 0.1)
  const half = head * 0.7
  const g = new Group({ hittable: false })
  g.add(
    new Path({
      path: `M ${axle.x} ${axle.y} L ${axle.x} ${tipY + head}`,
      stroke: TRAJECTORY.ego,
      strokeWidth: HEADING_LINE_WIDTH,
      strokeCap: 'round',
      hittable: false,
    }),
  )
  g.add(
    new Path({
      path: `M ${axle.x} ${tipY} L ${axle.x - half * 0.85} ${tipY + head} L ${axle.x + half * 0.85} ${tipY + head} Z`,
      fill: TRAJECTORY.ego,
      hittable: false,
    }),
  )
  g.add(
    new Text({
      x: axle.x + 8,
      y: (axle.y + tipY) / 2 - 6,
      text: `${speedMs} m/s · ${yawDeg.toFixed(2)}°`,
      fill: BRAND.navy,
      fontSize: 11,
      fontWeight: 'bold',
      hittable: false,
    }),
  )
  return g
}

export type EgoParts = {
  readonly group: Group
  /** Hit / highlight target (white body). */
  readonly body: Box
  readonly headingDeg: number
}

/**
 * Place ego so body center sits on `world` (Map sample placement),
 * then rotate about the rear axle (aitopo `angleAnchor`).
 */
export function createEgo(args: {
  readonly worldX: number
  readonly worldY: number
  readonly headingDeg: number
  readonly label?: string
  readonly speedMs?: number
}): EgoParts {
  const speedMs = args.speedMs ?? EGO_SPEED_MS
  const axle = axleLocal()
  const group = new Group({
    x: args.worldX - EGO_W / 2,
    y: args.worldY - EGO_H / 2,
    rotation: args.headingDeg,
    around: { x: axle.x, y: axle.y },
    hitChildren: false,
  })

  const body = new Box({
    x: 0,
    y: 0,
    width: EGO_W,
    height: EGO_H,
    fill: AGENT.ego.fill,
    stroke: AGENT.ego.stroke,
    strokeWidth: 1.5,
  })
  group.add(body)

  // Body frame at rear axle: +x forward (−Y), +y left (−X).
  group.add(axisPath(axle.x, axle.y, 0, -1, AXLE_X_LEN, FRAME_AXIS_X))
  group.add(axisPath(axle.x, axle.y, -1, 0, AXLE_Y_LEN, FRAME_AXIS_Y))
  group.add(
    new Ellipse({
      x: axle.x - 3.5,
      y: axle.y - 3.5,
      width: 7,
      height: 7,
      fill: BRAND.navy,
      stroke: AGENT.ego.fill,
      strokeWidth: 1,
      hittable: false,
    }),
  )
  group.add(
    new Text({
      x: axle.x + 5,
      y: axle.y + 4,
      text: 'O',
      fill: BRAND.navy,
      fontSize: 11,
      fontWeight: 'bold',
      hittable: false,
    }),
  )
  group.add(
    new Text({
      x: axle.x - 4,
      y: axle.y - AXLE_X_LEN - 14,
      text: 'x',
      fill: FRAME_AXIS_X,
      fontSize: 11,
      fontWeight: 'bold',
      hittable: false,
    }),
  )
  group.add(
    new Text({
      x: axle.x - AXLE_Y_LEN - 12,
      y: axle.y - 6,
      text: 'y',
      fill: FRAME_AXIS_Y,
      fontSize: 11,
      fontWeight: 'bold',
      hittable: false,
    }),
  )

  group.add(headingArrow(axle, speedMs, args.headingDeg))

  if (args.label) {
    group.add(
      new Text({
        x: 0,
        y: EGO_H + 4,
        width: EGO_W,
        text: args.label,
        fill: BRAND.navy,
        fontSize: 10,
        fontWeight: 'bold',
        textAlign: 'center',
        hittable: false,
      }),
    )
  }

  return { group, body, headingDeg: args.headingDeg }
}
