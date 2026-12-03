import '@leafer-in/viewport'
import { Box, Group, Leafer, Path, Text } from 'leafer-ui'
import { HD_SUCC_STYLE, SD_LINK_STYLE, successorEdge } from './edges.ts'
import { createEgo } from './ego.ts'
import {
  HD_OX,
  LANE_W,
  OY,
  ROAD_HALF,
  SD_OX,
  SPINE_SAMPLES,
  T_BLOCK,
  T_EGO,
  T_J1,
  T_J2,
  T_J3,
  T_WALK0,
  T_WALK1,
  TITLE_BAND,
  armPoints,
  frameAt,
  headingDeg,
  offsetPolyline,
  pointsToPath,
  ribbonPolygon,
  sampleSpine,
  spineAt,
  translatePoints,
  type Pt,
} from './geometry.ts'
import { clearSelection, tagInteractive, wireSelection, type HitMeta } from './interact.ts'
import { AGENT, BRAND, MAP, SIGNAL, TRAJECTORY } from './palette.ts'

const view = document.querySelector('#view')
if (!(view instanceof HTMLElement)) throw new Error('#view missing')

const hud = document.querySelector('#hud')
if (!(hud instanceof HTMLElement)) throw new Error('#hud missing')

const leafer = new Leafer({
  view,
  // Requires `@leafer-in/viewport` — plain leafer-ui leaves wheel/zoom as no-ops.
  type: 'viewport',
  fill: BRAND.background,
  wheel: {
    zoomMode: true, // trackpad / wheel zooms; Ctrl/⌘ also forces zoom
    zoomSpeed: 0.55,
    preventDefault: true,
  },
  zoom: { min: 0.15, max: 8 },
  move: { dragEmpty: true, dragOut: true },
})

function polyPath(
  points: readonly Pt[],
  style: { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number },
): Path {
  return new Path({
    path: pointsToPath(points, true),
    fill: style.fill,
    stroke: style.stroke,
    strokeWidth: style.strokeWidth ?? 1.2,
    opacity: style.opacity ?? 1,
  })
}

function linePath(
  points: readonly Pt[],
  style: { stroke: string; strokeWidth?: number; dashPattern?: number[]; opacity?: number },
): Path {
  return new Path({
    path: pointsToPath(points, false),
    stroke: style.stroke,
    strokeWidth: style.strokeWidth ?? 2,
    dashPattern: style.dashPattern,
    opacity: style.opacity ?? 1,
  })
}

function labelBox(args: {
  x: number
  y: number
  w: number
  h: number
  text: string
  fill: string
  stroke: string
  fontSize?: number
}): { readonly group: Group; readonly box: Box } {
  const group = new Group()
  const box = new Box({
    x: args.x,
    y: args.y,
    width: args.w,
    height: args.h,
    fill: args.fill,
    stroke: args.stroke,
    strokeWidth: 1.25,
  })
  group.add(box)
  group.add(
    new Text({
      x: args.x,
      y: args.y + args.h * 0.22,
      width: args.w,
      text: args.text,
      fill: BRAND.navy,
      fontSize: args.fontSize ?? 11,
      fontWeight: 'bold',
      textAlign: 'center',
      hittable: false,
    }),
  )
  return { group, box }
}

function hit(
  leaf: Path | Box | Group,
  panel: 'sd' | 'hd',
  id: string,
  kind: string,
  detail: string,
  opts?: { readonly draggable?: boolean; readonly highlight?: Box },
): void {
  tagInteractive(leaf, { id, kind, panel, detail }, opts)
}

function buildSdPanel(ox: number, oy: number): Group {
  const root = new Group({ name: 'sd' })
  const j1 = spineAt(T_J1)
  const j2 = spineAt(T_J2)
  const j3 = spineAt(T_J3)
  const ego = frameAt(T_EGO)
  const trunk = sampleSpine(SPINE_SAMPLES)

  root.add(
    labelBox({
      x: ox + 8,
      y: oy + 6,
      w: 176,
      h: TITLE_BAND - 12,
      text: 'SD Map (Leafer)',
      fill: AGENT.ego.fill,
      stroke: AGENT.ego.stroke,
      fontSize: 12,
    }).group,
  )

  const trunkLine = linePath(translatePoints(ox, oy, trunk), {
    stroke: MAP.baseline,
    strokeWidth: 5,
  })
  hit(trunkLine, 'sd', 'sd-trunk', 'path', 'S-curve trunk centerline')
  root.add(trunkLine)

  for (const [armCenter, dir, len, id, detail, width] of [
    [j1, 'e', 130, 'sd-j1-e', 'J1 east arm', 4] as const,
    [j1, 'w', 110, 'sd-j1-w', 'J1 west arm', 4] as const,
    [j3, 'w', 120, 'sd-j3-w', 'J3 park road', 3.5] as const,
  ]) {
    const line = linePath(translatePoints(ox, oy, armPoints(armCenter, dir, len)), {
      stroke: MAP.baseline,
      strokeWidth: width,
    })
    hit(line, 'sd', id, 'path', detail)
    root.add(line)
  }

  const junctions: { readonly p: Pt; readonly label: string; readonly size: number; readonly detail: string }[] =
    [
      { p: j1, label: 'J1', size: 34, detail: 'Signalized crossroads' },
      { p: j2, label: 'J2', size: 26, detail: 'Bend + PUDO' },
      { p: j3, label: 'J3', size: 26, detail: 'T-junction / carpark' },
    ]
  for (const j of junctions) {
    const { group, box } = labelBox({
      x: ox + j.p.x - j.size / 2,
      y: oy + j.p.y - j.size / 2,
      w: j.size,
      h: j.size,
      text: j.label,
      fill: MAP.intersection.fill,
      stroke: MAP.intersection.stroke,
    })
    hit(box, 'sd', `sd-${j.label.toLowerCase()}`, 'junction', j.detail)
    root.add(group)
  }

  // Map `sd-link-j1-j2` / `sd-link-j2-j3` — dashed successor edges.
  for (const [a, b, id] of [
    [junctions[0]!, junctions[1]!, 'sd-link-j1-j2'] as const,
    [junctions[1]!, junctions[2]!, 'sd-link-j2-j3'] as const,
  ]) {
    const { group, shaft } = successorEdge({
      from: { x: ox + a.p.x, y: oy + a.p.y },
      to: { x: ox + b.p.x, y: oy + b.p.y },
      fromHalf: a.size / 2,
      toHalf: b.size / 2,
      style: SD_LINK_STYLE,
    })
    hit(shaft, 'sd', id, 'edge', 'SD successor · dashed link')
    root.add(group)
  }

  const yaw = headingDeg(ego.tangent)
  const egoParts = createEgo({
    worldX: ox + ego.point.x,
    worldY: oy + ego.point.y,
    headingDeg: yaw,
    label: 'Ego',
  })
  hit(egoParts.group, 'sd', 'sd-ego', 'ego', `Heading ${yaw.toFixed(2)}° · rear-axle · drag`, {
    draggable: true,
    highlight: egoParts.body,
  })
  root.add(egoParts.group)

  return root
}

function buildHdPanel(ox: number, oy: number): Group {
  const root = new Group({ name: 'hd' })
  const j1 = spineAt(T_J1)
  const j2 = spineAt(T_J2)
  const j3 = spineAt(T_J3)
  const block = spineAt(T_BLOCK)
  const ego = frameAt(T_EGO)
  const trunk = sampleSpine(SPINE_SAMPLES)
  const half = LANE_W / 2

  root.add(
    labelBox({
      x: ox + 8,
      y: oy + 6,
      w: 200,
      h: TITLE_BAND - 12,
      text: 'HD Map (Leafer)',
      fill: AGENT.ego.fill,
      stroke: AGENT.ego.stroke,
      fontSize: 12,
    }).group,
  )

  for (const [center, s, id, detail] of [
    [j1, 34, 'hd-j1', 'J1 intersection pad'] as const,
    [j2, 24, 'hd-j2', 'J2 bend pad'] as const,
    [j3, 24, 'hd-j3', 'J3 T pad'] as const,
  ]) {
    const pad = polyPath(
      translatePoints(ox, oy, [
        { x: center.x - s, y: center.y - s },
        { x: center.x + s, y: center.y - s },
        { x: center.x + s, y: center.y + s },
        { x: center.x - s, y: center.y + s },
      ]),
      { fill: MAP.intersection.fill, stroke: MAP.intersection.stroke, opacity: 0.35 },
    )
    hit(pad, 'hd', id, 'intersection', detail)
    root.add(pad)
  }

  const laneL = polyPath(
    translatePoints(ox, oy, ribbonPolygon(offsetPolyline(trunk, half), half * 0.92)),
    { fill: MAP.lane.fill, stroke: MAP.lane.stroke, opacity: 0.5 },
  )
  hit(laneL, 'hd', 'hd-lane-l0', 'lane', 'Trunk left lane ribbon')
  root.add(laneL)

  const laneR = polyPath(
    translatePoints(ox, oy, ribbonPolygon(offsetPolyline(trunk, -half), half * 0.92)),
    { fill: MAP.lane.fill, stroke: MAP.lane.stroke, opacity: 0.5 },
  )
  hit(laneR, 'hd', 'hd-lane-l1', 'lane', 'Trunk right lane ribbon')
  root.add(laneR)

  for (const [center, dir, len, hw, id, detail] of [
    [j1, 'e', 130, ROAD_HALF, 'hd-lane-e', 'J1 east lane'] as const,
    [j1, 'w', 110, ROAD_HALF, 'hd-lane-w', 'J1 west lane'] as const,
    [j3, 'w', 120, ROAD_HALF * 0.9, 'hd-lane-park', 'J3 park lane'] as const,
  ]) {
    const lane = polyPath(translatePoints(ox, oy, ribbonPolygon(armPoints(center, dir, len), hw)), {
      fill: MAP.lane.fill,
      stroke: MAP.lane.stroke,
      opacity: 0.42,
    })
    hit(lane, 'hd', id, 'lane', detail)
    root.add(lane)
  }

  root.add(
    linePath(translatePoints(ox, oy, offsetPolyline(trunk, half)), {
      stroke: MAP.baseline,
      strokeWidth: 2,
    }),
  )
  root.add(
    linePath(translatePoints(ox, oy, offsetPolyline(trunk, -half)), {
      stroke: MAP.baseline,
      strokeWidth: 2,
    }),
  )
  root.add(
    linePath(translatePoints(ox, oy, trunk), {
      stroke: BRAND.darkAsphalt,
      strokeWidth: 1.4,
      dashPattern: [10, 8],
    }),
  )

  const stop = polyPath(
    translatePoints(ox, oy, [
      { x: j1.x - 28, y: j1.y + 28 },
      { x: j1.x + 28, y: j1.y + 28 },
      { x: j1.x + 28, y: j1.y + 33 },
      { x: j1.x - 28, y: j1.y + 33 },
    ]),
    { fill: MAP.stopLine.fill, stroke: MAP.stopLine.stroke, opacity: 0.9 },
  )
  hit(stop, 'hd', 'hd-stop', 'stop_line', 'J1 south stop line')
  root.add(stop)

  const xw = polyPath(
    translatePoints(ox, oy, [
      { x: j1.x - 30, y: j1.y + 38 },
      { x: j1.x + 30, y: j1.y + 38 },
      { x: j1.x + 30, y: j1.y + 52 },
      { x: j1.x - 30, y: j1.y + 52 },
    ]),
    { fill: MAP.crosswalk.fill, stroke: MAP.crosswalk.stroke, opacity: 0.5 },
  )
  hit(xw, 'hd', 'hd-xw', 'crosswalk', 'J1 south crosswalk')
  root.add(xw)

  const a = frameAt(T_WALK0)
  const b = frameAt(T_WALK1)
  const d = LANE_W + 6
  const w = 12
  const walk = polyPath(
    translatePoints(ox, oy, [
      { x: a.point.x + a.left.x * d, y: a.point.y + a.left.y * d },
      { x: b.point.x + b.left.x * d, y: b.point.y + b.left.y * d },
      { x: b.point.x + b.left.x * (d + w), y: b.point.y + b.left.y * (d + w) },
      { x: a.point.x + a.left.x * (d + w), y: a.point.y + a.left.y * (d + w) },
    ]),
    { fill: MAP.walkway.fill, stroke: MAP.walkway.stroke, opacity: 0.48 },
  )
  hit(walk, 'hd', 'hd-walk', 'walkway', 'Mid-trunk walkway')
  root.add(walk)

  const pudo = polyPath(
    translatePoints(ox, oy, [
      { x: j2.x + 36, y: j2.y - 16 },
      { x: j2.x + 72, y: j2.y - 18 },
      { x: j2.x + 74, y: j2.y + 14 },
      { x: j2.x + 38, y: j2.y + 16 },
    ]),
    { fill: MAP.pudo.fill, stroke: MAP.pudo.stroke, opacity: 0.42 },
  )
  hit(pudo, 'hd', 'hd-pudo', 'pudo', 'PUDO curb at J2')
  root.add(pudo)

  const park = polyPath(
    translatePoints(ox, oy, [
      { x: j3.x - 145, y: j3.y - 40 },
      { x: j3.x - 75, y: j3.y - 42 },
      { x: j3.x - 72, y: j3.y + 22 },
      { x: j3.x - 142, y: j3.y + 24 },
    ]),
    { fill: MAP.carpark.fill, stroke: MAP.carpark.stroke, opacity: 0.38 },
  )
  hit(park, 'hd', 'hd-carpark', 'carpark', 'Carpark at J3 west tip')
  root.add(park)

  const roadblock = polyPath(
    translatePoints(ox, oy, [
      { x: block.x - 16, y: block.y - 8 },
      { x: block.x + 16, y: block.y - 8 },
      { x: block.x + 16, y: block.y + 10 },
      { x: block.x - 16, y: block.y + 10 },
    ]),
    { fill: MAP.roadblock.fill, stroke: MAP.roadblock.stroke, opacity: 0.78 },
  )
  hit(roadblock, 'hd', 'hd-roadblock', 'roadblock', 'South-approach roadblock')
  root.add(roadblock)

  for (const [dx, dy, paint, phase] of [
    [40, 40, SIGNAL.red, 'red'] as const,
    [-40, 40, SIGNAL.green, 'green'] as const,
    [40, -40, SIGNAL.amber, 'amber'] as const,
  ]) {
    const { group, box } = labelBox({
      x: ox + j1.x + dx - 9,
      y: oy + j1.y + dy - 9,
      w: 18,
      h: 18,
      text: 'TL',
      fill: paint.fill,
      stroke: paint.stroke,
      fontSize: 8,
    })
    hit(box, 'hd', `hd-tl-${phase}`, 'signal', `Traffic light · ${phase}`)
    root.add(group)
  }

  for (const [dx, dy, paint, text, id, detail] of [
    [-22, 0, AGENT.trafficCone, 'C', 'hd-cone-1', 'Cone near roadblock'] as const,
    [22, 0, AGENT.trafficCone, 'C', 'hd-cone-2', 'Cone near roadblock'] as const,
    [0, 16, AGENT.barrier, 'B', 'hd-barrier', 'Barrier near roadblock'] as const,
  ]) {
    const { group, box } = labelBox({
      x: ox + block.x + dx - 6,
      y: oy + block.y + dy - 6,
      w: 12,
      h: 12,
      text,
      fill: paint.fill,
      stroke: paint.stroke,
      fontSize: 7,
    })
    hit(box, 'hd', id, 'hazard', detail)
    root.add(group)
  }

  // Map `hd-end-j*` lane_end anchors + cyan successor edges.
  const laneEnds: { readonly p: Pt; readonly label: string; readonly id: string }[] = [
    { p: j1, label: 'J1', id: 'hd-end-j1' },
    { p: j2, label: 'J2', id: 'hd-end-j2' },
    { p: j3, label: 'J3', id: 'hd-end-j3' },
  ]
  const laneEndHalf = 7
  for (const end of laneEnds) {
    const { group, box } = labelBox({
      x: ox + end.p.x - laneEndHalf,
      y: oy + end.p.y - laneEndHalf,
      w: laneEndHalf * 2,
      h: laneEndHalf * 2,
      text: end.label,
      fill: MAP.lane.fill,
      stroke: TRAJECTORY.ego,
      fontSize: 8,
    })
    hit(box, 'hd', end.id, 'lane_end', 'HD lane_end · successor anchor')
    root.add(group)
  }

  for (const [a, b, id] of [
    [laneEnds[0]!, laneEnds[1]!, 'hd-succ-j1-j2'] as const,
    [laneEnds[1]!, laneEnds[2]!, 'hd-succ-j2-j3'] as const,
  ]) {
    const { group, shaft } = successorEdge({
      from: { x: ox + a.p.x, y: oy + a.p.y },
      to: { x: ox + b.p.x, y: oy + b.p.y },
      fromHalf: laneEndHalf,
      toHalf: laneEndHalf,
      style: HD_SUCC_STYLE,
    })
    hit(shaft, 'hd', id, 'edge', 'HD lane_successor · cyan')
    root.add(group)
  }

  const yaw = headingDeg(ego.tangent)
  const egoParts = createEgo({
    worldX: ox + ego.point.x,
    worldY: oy + ego.point.y,
    headingDeg: yaw,
    label: 'Ego',
  })
  hit(egoParts.group, 'hd', 'hd-ego', 'ego', `Heading ${yaw.toFixed(2)}° · rear-axle · drag`, {
    draggable: true,
    highlight: egoParts.body,
  })
  root.add(egoParts.group)

  return root
}

function renderHud(meta: HitMeta | null): void {
  if (!meta) {
    hud.innerHTML =
      '<strong>Interactive</strong> — hover highlight · click select · drag Ego · empty-drag pan · wheel zoom'
    return
  }
  hud.innerHTML = `<strong>${meta.id}</strong> · ${meta.panel.toUpperCase()} · ${meta.kind}<br/><span>${meta.detail}</span>`
}

const world = new Group({ name: 'world', x: 36, y: 48, scale: 0.82 })
world.add(buildSdPanel(SD_OX, OY))
world.add(buildHdPanel(HD_OX, OY))
leafer.add(world)

wireSelection(leafer as never, meta => {
  renderHud(meta)
})

leafer.on('tap', (e: { readonly target?: { readonly isLeafer?: boolean } }) => {
  if (e.target?.isLeafer) {
    clearSelection()
    renderHud(null)
  }
})

renderHud(null)
