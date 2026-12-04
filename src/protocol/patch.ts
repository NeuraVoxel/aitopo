/**
 * Immutable GraphPatch application on GraphDocument.
 */

import { normalizeAngleDegrees, resolveAngleAnchor } from '../geom.ts'
import { assertFollowHostValid, expandFollowMotion } from '../model/follow.ts'
import { assertLayerIdsValid } from '../model/layer.ts'
import { assertGroupParentAcyclic } from './parse.ts'
import { graphPatchSchema, type GraphPatch, type GraphPatchOp } from './schema.ts'
import type {
  Alarm,
  GraphAngleAnchor,
  GraphDocument,
  GraphEdge,
  GraphEdgeStyle,
  GraphGroup,
  GraphGroupStyle,
  GraphNode,
  GraphNodeStyle,
  GraphPath,
  GraphPathStyle,
  GraphPose,
  GraphShapeNode,
  GraphShapeNodeStyle,
  GraphSize3,
} from './types.ts'

/**
 * Keep planar `x`/`y` and `pose.x`/`pose.y` mirrored after merge.
 * - Patch sets `pose` → `x`/`y` become `pose.x`/`pose.y` (pose wins if both set).
 * - Patch sets `x` and/or `y` while pose exists → update those pose axes; keep z/yaw/pitch/roll.
 * - No pose after merge → leave planar fields alone (do not invent pose).
 */
function syncPoseAndXY<T extends {
  readonly x?: number
  readonly y?: number
  readonly pose?: GraphPose
}>(
  element: T,
  patch: {
    readonly x?: number | undefined
    readonly y?: number | undefined
    readonly pose?: PoseInput | null | undefined
  },
): T {
  if (patch.pose !== undefined) {
    // `pose: null` clears pose; do not invent one or rewrite x/y from a missing pose.
    if (patch.pose === null) return element
    const pose = element.pose
    if (pose === undefined) return element
    return { ...element, x: pose.x, y: pose.y }
  }
  const pose = element.pose
  if (pose === undefined) return element
  if (patch.x === undefined && patch.y === undefined) return element
  return {
    ...element,
    pose: {
      ...pose,
      ...(patch.x !== undefined && element.x !== undefined ? { x: element.x } : {}),
      ...(patch.y !== undefined && element.y !== undefined ? { y: element.y } : {}),
    },
  }
}

/** Loose pose input (Zod partials may include explicit `undefined` optionals). */
type PoseInput = {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly yaw?: number | undefined
  readonly pitch?: number | undefined
  readonly roll?: number | undefined
}

type Size3Input = {
  readonly w: number
  readonly h: number
  readonly d: number
}

function asPose(raw: PoseInput): GraphPose {
  return {
    x: raw.x,
    y: raw.y,
    z: raw.z,
    ...(raw.yaw !== undefined ? { yaw: raw.yaw } : {}),
    ...(raw.pitch !== undefined ? { pitch: raw.pitch } : {}),
    ...(raw.roll !== undefined ? { roll: raw.roll } : {}),
  }
}

function asSize3(raw: Size3Input): GraphSize3 {
  return { w: raw.w, h: raw.h, d: raw.d }
}

function asAngle(raw: number | undefined): number | undefined {
  return raw === undefined ? undefined : normalizeAngleDegrees(raw)
}

function asAngleAnchor(
  raw: { readonly u?: number; readonly v?: number } | undefined,
): GraphAngleAnchor | undefined {
  if (raw === undefined) return undefined
  return resolveAngleAnchor(raw)
}

export type { GraphPatch, GraphPatchOp }

/**
 * Apply a structural patch to a document; returns a new document.
 * @param doc - current document (not mutated).
 * @param patch - ops list (validated).
 * @returns next document.
 * @throws on invalid patch or missing referents.
 */
export function applyPatch(doc: GraphDocument, patch: unknown): GraphDocument {
  const parsed = graphPatchSchema.safeParse(patch)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const path = issue?.path.join('.') || '(root)'
    throw new Error(`GraphPatch parse failed at ${path}: ${issue?.message ?? 'invalid patch'}`)
  }
  const expanded = expandFollowMotion(doc, parsed.data)
  // Homogeneous updateNode batches (OCC select-all move): one node-index pass,
  // not N× findIndex+slice after a full structuredClone.
  let next: GraphDocument
  if (isUpdateNodeOnlyPatch(expanded.ops)) {
    next = applyUpdateNodeBatch(doc, expanded.ops)
  } else {
    next = structuredClone(doc)
    for (const op of expanded.ops) {
      next = applyOp(next, op)
    }
  }
  assertGroupParentAcyclic(next.groups ?? [])
  assertFollowHostValid(next)
  assertLayerIdsValid(next)
  return next
}

type UpdateNodeOp = Extract<GraphPatchOp, { op: 'updateNode' }>

function isUpdateNodeOnlyPatch(
  ops: readonly GraphPatchOp[],
): ops is readonly UpdateNodeOp[] {
  return ops.length > 0 && ops.every(op => op.op === 'updateNode')
}

/**
 * Apply only `updateNode` ops in O(nodes + ops) with shallow document copy.
 * Later ops for the same id merge over earlier patches.
 */
function applyUpdateNodeBatch(
  doc: GraphDocument,
  ops: readonly UpdateNodeOp[],
): GraphDocument {
  const merged = new Map<string, UpdateNodeOp['patch']>()
  for (const op of ops) {
    const prev = merged.get(op.id)
    merged.set(op.id, prev === undefined ? { ...op.patch } : { ...prev, ...op.patch })
  }
  const indexById = new Map<string, number>()
  for (let i = 0; i < doc.nodes.length; i += 1) {
    indexById.set(doc.nodes[i]!.id, i)
  }
  for (const id of merged.keys()) {
    if (!indexById.has(id)) throw new Error(`updateNode: missing id ${id}`)
  }
  const nodes = doc.nodes.slice()
  for (const [id, patch] of merged) {
    const index = indexById.get(id)!
    nodes[index] = mergeNode(nodes[index]!, patch)
  }
  return { ...doc, nodes }
}

function applyOp(doc: GraphDocument, op: GraphPatchOp): GraphDocument {
  switch (op.op) {
    case 'addNode': {
      if (doc.nodes.some(n => n.id === op.node.id)) {
        throw new Error(`addNode: duplicate id ${op.node.id}`)
      }
      if ((doc.groups ?? []).some(g => g.id === op.node.id)) {
        throw new Error(`addNode: id ${op.node.id} already used by a group`)
      }
      if ((doc.paths ?? []).some(p => p.id === op.node.id)) {
        throw new Error(`addNode: id ${op.node.id} already used by a path`)
      }
      if ((doc.shapeNodes ?? []).some(s => s.id === op.node.id)) {
        throw new Error(`addNode: id ${op.node.id} already used by a shapeNode`)
      }
      return { ...doc, nodes: [...doc.nodes, asNode(op.node)] }
    }
    case 'updateNode': {
      const index = doc.nodes.findIndex(n => n.id === op.id)
      if (index < 0) throw new Error(`updateNode: missing id ${op.id}`)
      const current = doc.nodes[index]!
      const nodes = doc.nodes.slice()
      nodes[index] = mergeNode(current, op.patch)
      return { ...doc, nodes }
    }
    case 'removeNode': {
      if (!doc.nodes.some(n => n.id === op.id)) {
        throw new Error(`removeNode: missing id ${op.id}`)
      }
      return {
        ...doc,
        nodes: doc.nodes.filter(n => n.id !== op.id),
        edges: doc.edges.filter(e => e.from !== op.id && e.to !== op.id),
      }
    }
    case 'addEdge': {
      if (doc.edges.some(e => e.id === op.edge.id)) {
        throw new Error(`addEdge: duplicate id ${op.edge.id}`)
      }
      if ((doc.paths ?? []).some(p => p.id === op.edge.id)) {
        throw new Error(`addEdge: id ${op.edge.id} already used by a path`)
      }
      if ((doc.shapeNodes ?? []).some(s => s.id === op.edge.id)) {
        throw new Error(`addEdge: id ${op.edge.id} already used by a shapeNode`)
      }
      assertEdgeEndpointsExist(doc, op.edge.from, op.edge.to, op.edge.id)
      const { style: rawStyle, ...edgeRest } = op.edge
      return {
        ...doc,
        edges: [...doc.edges, asEdge({
          ...edgeRest,
          ...(rawStyle !== undefined ? { style: asEdgeStyle(rawStyle) } : {}),
        })],
      }
    }
    case 'updateEdge': {
      const index = doc.edges.findIndex(e => e.id === op.id)
      if (index < 0) throw new Error(`updateEdge: missing id ${op.id}`)
      const current = doc.edges[index]!
      const edges = doc.edges.slice()
      const { style: rawStyle, ...patchRest } = op.patch
      edges[index] = mergeEdge(current, {
        ...patchRest,
        ...(rawStyle !== undefined ? { style: asEdgeStyle(rawStyle) } : {}),
      })
      return { ...doc, edges }
    }
    case 'removeEdge': {
      if (!doc.edges.some(e => e.id === op.id)) {
        throw new Error(`removeEdge: missing id ${op.id}`)
      }
      return { ...doc, edges: doc.edges.filter(e => e.id !== op.id) }
    }
    case 'addGroup': {
      if ((doc.groups ?? []).some(g => g.id === op.group.id)) {
        throw new Error(`addGroup: duplicate id ${op.group.id}`)
      }
      if (doc.nodes.some(n => n.id === op.group.id)) {
        throw new Error(`addGroup: id ${op.group.id} already used by a node`)
      }
      if ((doc.paths ?? []).some(p => p.id === op.group.id)) {
        throw new Error(`addGroup: id ${op.group.id} already used by a path`)
      }
      if ((doc.shapeNodes ?? []).some(s => s.id === op.group.id)) {
        throw new Error(`addGroup: id ${op.group.id} already used by a shapeNode`)
      }
      const { style: rawStyle, ...groupRest } = op.group
      return {
        ...doc,
        groups: [...(doc.groups ?? []), asGroup({
          ...groupRest,
          ...(rawStyle !== undefined ? { style: asGroupStyle(rawStyle) } : {}),
        })],
      }
    }
    case 'updateGroup': {
      const groups = doc.groups ?? []
      const index = groups.findIndex(g => g.id === op.id)
      if (index < 0) throw new Error(`updateGroup: missing id ${op.id}`)
      const current = groups[index]!
      const next = groups.slice()
      const { style: rawStyle, ...patchRest } = op.patch
      next[index] = mergeGroup(current, {
        ...patchRest,
        ...(rawStyle !== undefined ? { style: asGroupStyle(rawStyle) } : {}),
      })
      return { ...doc, groups: next }
    }
    case 'removeGroup': {
      const groups = doc.groups ?? []
      if (!groups.some(g => g.id === op.id)) {
        throw new Error(`removeGroup: missing id ${op.id}`)
      }
      return {
        ...doc,
        groups: groups.filter(g => g.id !== op.id),
        edges: doc.edges.filter(e => e.from !== op.id && e.to !== op.id),
      }
    }
    case 'addPath': {
      const paths = doc.paths ?? []
      if (paths.some(p => p.id === op.path.id)) {
        throw new Error(`addPath: duplicate id ${op.path.id}`)
      }
      if (doc.nodes.some(n => n.id === op.path.id)) {
        throw new Error(`addPath: id ${op.path.id} already used by a node`)
      }
      if (doc.edges.some(e => e.id === op.path.id)) {
        throw new Error(`addPath: id ${op.path.id} already used by an edge`)
      }
      if ((doc.groups ?? []).some(g => g.id === op.path.id)) {
        throw new Error(`addPath: id ${op.path.id} already used by a group`)
      }
      if ((doc.shapeNodes ?? []).some(s => s.id === op.path.id)) {
        throw new Error(`addPath: id ${op.path.id} already used by a shapeNode`)
      }
      const { style: rawStyle, ...pathRest } = op.path
      return {
        ...doc,
        paths: [...paths, asPath({
          ...pathRest,
          ...(rawStyle !== undefined ? { style: asPathStyle(rawStyle) } : {}),
        })],
      }
    }
    case 'updatePath': {
      const paths = doc.paths ?? []
      const index = paths.findIndex(p => p.id === op.id)
      if (index < 0) throw new Error(`updatePath: missing id ${op.id}`)
      const current = paths[index]!
      const next = paths.slice()
      const { style: rawStyle, ...patchRest } = op.patch
      const merged = mergePath(current, {
        ...patchRest,
        ...(rawStyle !== undefined ? { style: asPathStyle(rawStyle) } : {}),
      })
      assertPathPointsArity(merged, 'updatePath')
      next[index] = merged
      return { ...doc, paths: next }
    }
    case 'removePath': {
      const paths = doc.paths ?? []
      if (!paths.some(p => p.id === op.id)) {
        throw new Error(`removePath: missing id ${op.id}`)
      }
      return { ...doc, paths: paths.filter(p => p.id !== op.id) }
    }
    case 'addShapeNode': {
      const shapeNodes = doc.shapeNodes ?? []
      if (shapeNodes.some(s => s.id === op.shapeNode.id)) {
        throw new Error(`addShapeNode: duplicate id ${op.shapeNode.id}`)
      }
      if (doc.nodes.some(n => n.id === op.shapeNode.id)) {
        throw new Error(`addShapeNode: id ${op.shapeNode.id} already used by a node`)
      }
      if (doc.edges.some(e => e.id === op.shapeNode.id)) {
        throw new Error(`addShapeNode: id ${op.shapeNode.id} already used by an edge`)
      }
      if ((doc.groups ?? []).some(g => g.id === op.shapeNode.id)) {
        throw new Error(`addShapeNode: id ${op.shapeNode.id} already used by a group`)
      }
      if ((doc.paths ?? []).some(p => p.id === op.shapeNode.id)) {
        throw new Error(`addShapeNode: id ${op.shapeNode.id} already used by a path`)
      }
      const { style: rawStyle, ...shapeRest } = op.shapeNode
      return {
        ...doc,
        shapeNodes: [...shapeNodes, asShapeNode({
          ...shapeRest,
          ...(rawStyle !== undefined ? { style: asShapeNodeStyle(rawStyle) } : {}),
        })],
      }
    }
    case 'updateShapeNode': {
      const shapeNodes = doc.shapeNodes ?? []
      const index = shapeNodes.findIndex(s => s.id === op.id)
      if (index < 0) throw new Error(`updateShapeNode: missing id ${op.id}`)
      const current = shapeNodes[index]!
      const next = shapeNodes.slice()
      const { style: rawStyle, ...patchRest } = op.patch
      const merged = mergeShapeNode(current, {
        ...patchRest,
        ...(rawStyle !== undefined ? { style: asShapeNodeStyle(rawStyle) } : {}),
      })
      assertPathPointsArity(merged, 'updateShapeNode')
      next[index] = merged
      return { ...doc, shapeNodes: next }
    }
    case 'removeShapeNode': {
      const shapeNodes = doc.shapeNodes ?? []
      if (!shapeNodes.some(s => s.id === op.id)) {
        throw new Error(`removeShapeNode: missing id ${op.id}`)
      }
      return { ...doc, shapeNodes: shapeNodes.filter(s => s.id !== op.id) }
    }
    case 'setAlarms': {
      if (op.target === 'node') {
        return setNodeAlarms(doc, op.elementId, op.alarms.map(asAlarm))
      }
      return setEdgeAlarms(doc, op.elementId, op.alarms.map(asAlarm))
    }
    case 'setViewport':
      return { ...doc, viewport: op.viewport }
    case 'setSelection':
      return doc
    case 'enterSubNetwork':
    case 'exitSubNetwork':
      return doc
    default: {
      const _exhaustive: never = op
      throw new Error(`unhandled patch op: ${JSON.stringify(_exhaustive)}`)
    }
  }
}

function asAlarm(raw: {
  id: string
  level: Alarm['level']
  message: string
  ts?: string | undefined
}): Alarm {
  return raw.ts === undefined
    ? { id: raw.id, level: raw.level, message: raw.message }
    : { id: raw.id, level: raw.level, message: raw.message, ts: raw.ts }
}

function asNode(raw: {
  id: string
  type: string
  label: string
  label2?: string | undefined
  icon?: string | undefined
  vectorImage?: string | undefined
  tooltip?: string | undefined
  status?: string | undefined
  x?: number | undefined
  y?: number | undefined
  w?: number | undefined
  h?: number | undefined
  pose?: PoseInput | undefined
  size3?: Size3Input | undefined
  angle?: number | undefined
  angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
  parentId?: string | undefined
  groupId?: string | undefined
  networkId?: string | undefined
  locked?: boolean | undefined
  followHostId?: string | undefined
  layerId?: string | undefined
  alarms?: Array<{
    id: string
    level: Alarm['level']
    message: string
    ts?: string | undefined
  }> | undefined
  style?: object | undefined
  data?: Record<string, unknown> | undefined
}): GraphNode {
  const node: GraphNode = { id: raw.id, type: raw.type, label: raw.label }
  return syncPoseAndXY(applyOptionalNode(node, {
    label2: raw.label2,
    icon: raw.icon,
    vectorImage: raw.vectorImage,
    tooltip: raw.tooltip,
    status: raw.status,
    x: raw.x,
    y: raw.y,
    w: raw.w,
    h: raw.h,
    pose: raw.pose !== undefined ? asPose(raw.pose) : undefined,
    size3: raw.size3 !== undefined ? asSize3(raw.size3) : undefined,
    angle: asAngle(raw.angle),
    angleAnchor: asAngleAnchor(raw.angleAnchor),
    parentId: raw.parentId,
    groupId: raw.groupId,
    networkId: raw.networkId,
    locked: raw.locked,
    followHostId: raw.followHostId,
    layerId: raw.layerId,
    alarms: raw.alarms,
    style: raw.style !== undefined ? asNodeStyle(raw.style) : undefined,
    data: raw.data,
  }), { x: raw.x, y: raw.y, pose: raw.pose })
}

function mergeNode(
  current: GraphNode,
  patch: {
    type?: string | undefined
    label?: string | undefined
    label2?: string | undefined
    icon?: string | undefined
    vectorImage?: string | undefined
    tooltip?: string | undefined
    status?: string | undefined
    x?: number | undefined
    y?: number | undefined
    w?: number | undefined
    h?: number | undefined
    pose?: PoseInput | null | undefined
    size3?: Size3Input | null | undefined
    angle?: number | undefined
    angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
    parentId?: string | undefined
    groupId?: string | null | undefined
    networkId?: string | undefined
    locked?: boolean | undefined
    followHostId?: string | null | undefined
    layerId?: string | null | undefined
    alarms?: Array<{
      id: string
      level: Alarm['level']
      message: string
      ts?: string | undefined
    }> | undefined
    style?: object | undefined
    data?: Record<string, unknown> | undefined
  },
): GraphNode {
  const base: GraphNode = {
    id: current.id,
    type: patch.type ?? current.type,
    label: patch.label ?? current.label,
  }
  const groupId = patch.groupId === null
    ? undefined
    : (patch.groupId ?? current.groupId)
  const followHostId = patch.followHostId === null
    ? undefined
    : (patch.followHostId ?? current.followHostId)
  const layerId = patch.layerId === null
    ? undefined
    : (patch.layerId ?? current.layerId)
  const pose = patch.pose === null
    ? undefined
    : (patch.pose !== undefined
      ? asPose(patch.pose)
      : (current.pose !== undefined ? asPose(current.pose) : undefined))
  const size3 = patch.size3 === null
    ? undefined
    : (patch.size3 !== undefined
      ? asSize3(patch.size3)
      : (current.size3 !== undefined ? asSize3(current.size3) : undefined))
  const merged = applyOptionalNode(base, {
    label2: patch.label2 ?? current.label2,
    icon: patch.icon ?? current.icon,
    vectorImage: patch.vectorImage ?? current.vectorImage,
    tooltip: patch.tooltip ?? current.tooltip,
    status: patch.status ?? current.status,
    x: patch.x ?? current.x,
    y: patch.y ?? current.y,
    w: patch.w ?? current.w,
    h: patch.h ?? current.h,
    pose,
    size3,
    angle: asAngle(patch.angle !== undefined ? patch.angle : current.angle),
    angleAnchor: asAngleAnchor(
      patch.angleAnchor !== undefined ? patch.angleAnchor : current.angleAnchor,
    ),
    parentId: patch.parentId ?? current.parentId,
    groupId,
    networkId: patch.networkId ?? current.networkId,
    locked: patch.locked ?? current.locked,
    followHostId,
    layerId,
    alarms: patch.alarms ?? current.alarms?.map(a => ({ ...a })),
    style: patch.style !== undefined
      ? mergeNodeStyle(current.style, asNodeStyle(patch.style))
      : current.style,
    data: patch.data ?? (current.data !== undefined ? { ...current.data } : undefined),
  })
  return syncPoseAndXY(merged, patch)
}

/** One-level style merge: top keys overwrite; nested objects replace as units. */
function mergeNodeStyle(
  current: GraphNodeStyle | undefined,
  patch: GraphNodeStyle,
): GraphNodeStyle {
  return { ...(current ?? {}), ...patch }
}

/** Normalize zod style bags under exactOptionalPropertyTypes. */
function asNodeStyle(raw: object): GraphNodeStyle {
  return raw as GraphNodeStyle
}

function applyOptionalNode(
  node: GraphNode,
  raw: {
    label2?: string | undefined
    icon?: string | undefined
    vectorImage?: string | undefined
    tooltip?: string | undefined
    status?: string | undefined
    x?: number | undefined
    y?: number | undefined
    w?: number | undefined
    h?: number | undefined
    pose?: GraphPose | undefined
    size3?: GraphSize3 | undefined
    angle?: number | undefined
    angleAnchor?: GraphAngleAnchor | undefined
    parentId?: string | undefined
    groupId?: string | undefined
    networkId?: string | undefined
    locked?: boolean | undefined
    followHostId?: string | undefined
    layerId?: string | undefined
    alarms?: Array<{
      id: string
      level: Alarm['level']
      message: string
      ts?: string | undefined
    }> | readonly Alarm[] | undefined
    style?: GraphNodeStyle | undefined
    data?: Record<string, unknown> | undefined
  },
): GraphNode {
  return {
    ...node,
    ...(raw.label2 !== undefined ? { label2: raw.label2 } : {}),
    ...(raw.icon !== undefined ? { icon: raw.icon } : {}),
    ...(raw.vectorImage !== undefined ? { vectorImage: raw.vectorImage } : {}),
    ...(raw.tooltip !== undefined ? { tooltip: raw.tooltip } : {}),
    ...(raw.status !== undefined ? { status: raw.status } : {}),
    ...(raw.x !== undefined ? { x: raw.x } : {}),
    ...(raw.y !== undefined ? { y: raw.y } : {}),
    ...(raw.w !== undefined ? { w: raw.w } : {}),
    ...(raw.h !== undefined ? { h: raw.h } : {}),
    ...(raw.pose !== undefined ? { pose: raw.pose } : {}),
    ...(raw.size3 !== undefined ? { size3: raw.size3 } : {}),
    ...(raw.angle !== undefined ? { angle: raw.angle } : {}),
    ...(raw.angleAnchor !== undefined ? { angleAnchor: raw.angleAnchor } : {}),
    ...(raw.parentId !== undefined ? { parentId: raw.parentId } : {}),
    ...(raw.groupId !== undefined ? { groupId: raw.groupId } : {}),
    ...(raw.networkId !== undefined ? { networkId: raw.networkId } : {}),
    ...(raw.locked !== undefined ? { locked: raw.locked } : {}),
    ...(raw.followHostId !== undefined ? { followHostId: raw.followHostId } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.alarms !== undefined ? { alarms: [...raw.alarms].map(asAlarm) } : {}),
    ...(raw.style !== undefined ? { style: raw.style } : {}),
    ...(raw.data !== undefined ? { data: raw.data } : {}),
  }
}

function asEdge(raw: {
  id: string
  from: string
  to: string
  kind?: string | undefined
  waypoints?: Array<{ x: number; y: number }> | undefined
  shapePoints?: Array<{ x: number; y: number }> | undefined
  fromAnchor?: GraphEdge['fromAnchor']
  toAnchor?: GraphEdge['toAnchor']
  fromOutset?: number | undefined
  toOutset?: number | undefined
  label?: string | undefined
  label2?: string | undefined
  tooltip?: string | undefined
  layerId?: string | undefined
  alarms?: Array<{
    id: string
    level: Alarm['level']
    message: string
    ts?: string | undefined
  }> | undefined
  style?: GraphEdgeStyle | undefined
  data?: Record<string, unknown> | undefined
}): GraphEdge {
  return {
    id: raw.id,
    from: raw.from,
    to: raw.to,
    ...(raw.kind !== undefined ? { kind: raw.kind } : {}),
    ...(raw.waypoints !== undefined
      ? { waypoints: raw.waypoints.map(p => ({ x: p.x, y: p.y })) }
      : {}),
    ...(raw.shapePoints !== undefined
      ? { shapePoints: raw.shapePoints.map(p => ({ x: p.x, y: p.y })) }
      : {}),
    ...(raw.fromAnchor !== undefined ? { fromAnchor: raw.fromAnchor } : {}),
    ...(raw.toAnchor !== undefined ? { toAnchor: raw.toAnchor } : {}),
    ...(raw.fromOutset !== undefined ? { fromOutset: raw.fromOutset } : {}),
    ...(raw.toOutset !== undefined ? { toOutset: raw.toOutset } : {}),
    ...(raw.label !== undefined ? { label: raw.label } : {}),
    ...(raw.label2 !== undefined ? { label2: raw.label2 } : {}),
    ...(raw.tooltip !== undefined ? { tooltip: raw.tooltip } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.alarms !== undefined ? { alarms: raw.alarms.map(asAlarm) } : {}),
    ...(raw.style !== undefined ? { style: asEdgeStyle(raw.style) } : {}),
    ...(raw.data !== undefined ? { data: raw.data } : {}),
  }
}

function mergeEdge(
  current: GraphEdge,
  patch: {
    from?: string | undefined
    to?: string | undefined
    kind?: string | undefined
    waypoints?: Array<{ x: number; y: number }> | undefined
    shapePoints?: Array<{ x: number; y: number }> | undefined
    fromAnchor?: GraphEdge['fromAnchor']
    toAnchor?: GraphEdge['toAnchor']
    fromOutset?: number | undefined
    toOutset?: number | undefined
    label?: string | undefined
    label2?: string | undefined
    tooltip?: string | undefined
    layerId?: string | null | undefined
    alarms?: Array<{
      id: string
      level: Alarm['level']
      message: string
      ts?: string | undefined
    }> | undefined
    style?: GraphEdgeStyle | undefined
    data?: Record<string, unknown> | undefined
  },
): GraphEdge {
  const waypoints = patch.waypoints !== undefined
    ? patch.waypoints
    : current.waypoints !== undefined
      ? current.waypoints.map(p => ({ x: p.x, y: p.y }))
      : undefined
  const shapePoints = patch.shapePoints !== undefined
    ? patch.shapePoints
    : current.shapePoints !== undefined
      ? current.shapePoints.map(p => ({ x: p.x, y: p.y }))
      : undefined
  const layerId = patch.layerId === null
    ? undefined
    : (patch.layerId ?? current.layerId)
  const edge = asEdge({
    id: current.id,
    from: patch.from ?? current.from,
    to: patch.to ?? current.to,
    kind: patch.kind ?? current.kind,
    ...(waypoints !== undefined ? { waypoints } : {}),
    ...(shapePoints !== undefined ? { shapePoints } : {}),
    fromAnchor: patch.fromAnchor ?? current.fromAnchor,
    toAnchor: patch.toAnchor ?? current.toAnchor,
    fromOutset: patch.fromOutset ?? current.fromOutset,
    toOutset: patch.toOutset ?? current.toOutset,
    label: patch.label ?? current.label,
    label2: patch.label2 ?? current.label2,
    tooltip: patch.tooltip ?? current.tooltip,
    layerId,
    alarms: patch.alarms ?? current.alarms?.map(a => ({ ...a })),
    style: patch.style !== undefined
      ? mergeEdgeStyle(current.style, asEdgeStyle(patch.style))
      : current.style,
    data: patch.data ?? (current.data !== undefined ? { ...current.data } : undefined),
  })
  // Empty waypoints clear custom routing back to auto.
  if (patch.waypoints !== undefined && patch.waypoints.length === 0) {
    const { waypoints: _cleared, ...rest } = edge
    void _cleared
    return rest
  }
  if (patch.shapePoints !== undefined && patch.shapePoints.length === 0) {
    const { shapePoints: _cleared, ...rest } = edge
    void _cleared
    return rest
  }
  return edge
}

/** One-level style merge: top keys overwrite; nested objects replace as units. */
function mergeEdgeStyle(
  current: GraphEdgeStyle | undefined,
  patch: GraphEdgeStyle,
): GraphEdgeStyle {
  return { ...(current ?? {}), ...patch }
}

/** Normalize zod style bags under exactOptionalPropertyTypes. */
function asEdgeStyle(raw: object): GraphEdgeStyle {
  return raw as GraphEdgeStyle
}

type GroupFields = {
  id: string
  label: string
  kind?: string | undefined
  label2?: string | undefined
  tooltip?: string | undefined
  memberIds: readonly string[]
  parentId?: string | undefined
  expanded?: boolean | undefined
  x?: number | undefined
  y?: number | undefined
  w?: number | undefined
  h?: number | undefined
  pose?: PoseInput | undefined
  size3?: Size3Input | undefined
  angle?: number | undefined
  angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
  locked?: boolean | undefined
  followHostId?: string | undefined
  layerId?: string | undefined
  icon?: string | undefined
  alarms?: Array<{
    id: string
    level: Alarm['level']
    message: string
    ts?: string | undefined
  }> | undefined
  style?: GraphGroupStyle | undefined
  data?: Readonly<Record<string, unknown>> | undefined
}

function buildGroup(raw: GroupFields): GraphGroup {
  const angle = asAngle(raw.angle)
  const angleAnchor = asAngleAnchor(raw.angleAnchor)
  return {
    id: raw.id,
    label: raw.label,
    memberIds: [...raw.memberIds],
    ...(raw.kind !== undefined ? { kind: raw.kind } : {}),
    ...(raw.label2 !== undefined ? { label2: raw.label2 } : {}),
    ...(raw.tooltip !== undefined ? { tooltip: raw.tooltip } : {}),
    ...(raw.parentId !== undefined ? { parentId: raw.parentId } : {}),
    ...(raw.expanded !== undefined ? { expanded: raw.expanded } : {}),
    ...(raw.x !== undefined ? { x: raw.x } : {}),
    ...(raw.y !== undefined ? { y: raw.y } : {}),
    ...(raw.w !== undefined ? { w: raw.w } : {}),
    ...(raw.h !== undefined ? { h: raw.h } : {}),
    ...(raw.pose !== undefined ? { pose: asPose(raw.pose) } : {}),
    ...(raw.size3 !== undefined ? { size3: asSize3(raw.size3) } : {}),
    ...(angle !== undefined ? { angle } : {}),
    ...(angleAnchor !== undefined ? { angleAnchor } : {}),
    ...(raw.locked !== undefined ? { locked: raw.locked } : {}),
    ...(raw.followHostId !== undefined ? { followHostId: raw.followHostId } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.icon !== undefined ? { icon: raw.icon } : {}),
    ...(raw.alarms !== undefined ? { alarms: raw.alarms.map(asAlarm) } : {}),
    ...(raw.style !== undefined ? { style: asGroupStyle(raw.style) } : {}),
    ...(raw.data !== undefined ? { data: raw.data } : {}),
  }
}

function asGroup(raw: GroupFields): GraphGroup {
  return syncPoseAndXY(buildGroup(raw), { x: raw.x, y: raw.y, pose: raw.pose })
}

function mergeGroup(
  current: GraphGroup,
  patch: {
    label?: string | undefined
    kind?: string | undefined
    label2?: string | undefined
    tooltip?: string | undefined
    memberIds?: readonly string[] | undefined
    parentId?: string | undefined
    expanded?: boolean | undefined
    x?: number | undefined
    y?: number | undefined
    w?: number | undefined
    h?: number | undefined
    pose?: PoseInput | null | undefined
    size3?: Size3Input | null | undefined
    angle?: number | undefined
    angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
    locked?: boolean | undefined
    followHostId?: string | null | undefined
    layerId?: string | null | undefined
    icon?: string | undefined
    alarms?: Array<{
      id: string
      level: Alarm['level']
      message: string
      ts?: string | undefined
    }> | undefined
    style?: GraphGroupStyle | undefined
    data?: Readonly<Record<string, unknown>> | undefined
  },
): GraphGroup {
  const followHostId = patch.followHostId === null
    ? undefined
    : (patch.followHostId ?? current.followHostId)
  const layerId = patch.layerId === null
    ? undefined
    : (patch.layerId ?? current.layerId)
  const pose = patch.pose === null
    ? undefined
    : (patch.pose !== undefined ? patch.pose : current.pose)
  const size3 = patch.size3 === null
    ? undefined
    : (patch.size3 !== undefined ? patch.size3 : current.size3)
  const merged = buildGroup({
    id: current.id,
    label: patch.label ?? current.label,
    kind: patch.kind ?? current.kind,
    label2: patch.label2 ?? current.label2,
    tooltip: patch.tooltip ?? current.tooltip,
    memberIds: patch.memberIds ?? current.memberIds,
    parentId: patch.parentId ?? current.parentId,
    expanded: patch.expanded ?? current.expanded,
    x: patch.x ?? current.x,
    y: patch.y ?? current.y,
    w: patch.w ?? current.w,
    h: patch.h ?? current.h,
    pose,
    size3,
    angle: patch.angle !== undefined ? patch.angle : current.angle,
    angleAnchor: patch.angleAnchor !== undefined
      ? patch.angleAnchor
      : current.angleAnchor,
    locked: patch.locked ?? current.locked,
    followHostId,
    layerId,
    icon: patch.icon ?? current.icon,
    alarms: patch.alarms ?? current.alarms?.map(a => ({
      id: a.id,
      level: a.level,
      message: a.message,
      ...(a.ts !== undefined ? { ts: a.ts } : {}),
    })),
    style: patch.style !== undefined
      ? mergeGroupStyle(current.style, asGroupStyle(patch.style))
      : current.style,
    data: patch.data ?? current.data,
  })
  return syncPoseAndXY(merged, patch)
}

/** One-level style merge: top keys overwrite; nested objects replace as units. */
function mergeGroupStyle(
  current: GraphGroupStyle | undefined,
  patch: GraphGroupStyle,
): GraphGroupStyle {
  return { ...(current ?? {}), ...patch }
}

/** Normalize zod style bags under exactOptionalPropertyTypes. */
function asGroupStyle(raw: object): GraphGroupStyle {
  return raw as GraphGroupStyle
}

function asPath(raw: {
  id: string
  points: readonly { readonly x: number; readonly y: number }[]
  closed?: boolean | undefined
  label?: string | undefined
  tooltip?: string | undefined
  locked?: boolean | undefined
  angle?: number | undefined
  angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
  followHostId?: string | undefined
  layerId?: string | undefined
  style?: GraphPathStyle | undefined
  data?: Readonly<Record<string, unknown>> | undefined
}): GraphPath {
  const angle = asAngle(raw.angle)
  const angleAnchor = asAngleAnchor(raw.angleAnchor)
  return {
    id: raw.id,
    points: raw.points.map(p => ({ x: p.x, y: p.y })),
    ...(raw.closed !== undefined ? { closed: raw.closed } : {}),
    ...(raw.label !== undefined ? { label: raw.label } : {}),
    ...(raw.tooltip !== undefined ? { tooltip: raw.tooltip } : {}),
    ...(raw.locked !== undefined ? { locked: raw.locked } : {}),
    ...(angle !== undefined ? { angle } : {}),
    ...(angleAnchor !== undefined ? { angleAnchor } : {}),
    ...(raw.followHostId !== undefined ? { followHostId: raw.followHostId } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.style !== undefined ? { style: asPathStyle(raw.style) } : {}),
    ...(raw.data !== undefined ? { data: raw.data } : {}),
  }
}

function mergePath(
  current: GraphPath,
  patch: {
    points?: readonly { readonly x: number; readonly y: number }[] | undefined
    closed?: boolean | undefined
    label?: string | undefined
    tooltip?: string | undefined
    locked?: boolean | undefined
    angle?: number | undefined
    angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
    followHostId?: string | null | undefined
    layerId?: string | null | undefined
    style?: GraphPathStyle | undefined
    data?: Readonly<Record<string, unknown>> | undefined
  },
): GraphPath {
  const followHostId = patch.followHostId === null
    ? undefined
    : (patch.followHostId ?? current.followHostId)
  const layerId = patch.layerId === null
    ? undefined
    : (patch.layerId ?? current.layerId)
  return asPath({
    id: current.id,
    points: patch.points !== undefined
      ? patch.points
      : current.points.map(p => ({ x: p.x, y: p.y })),
    closed: patch.closed ?? current.closed,
    label: patch.label ?? current.label,
    tooltip: patch.tooltip ?? current.tooltip,
    locked: patch.locked ?? current.locked,
    angle: patch.angle !== undefined ? patch.angle : current.angle,
    angleAnchor: patch.angleAnchor !== undefined
      ? patch.angleAnchor
      : current.angleAnchor,
    followHostId,
    layerId,
    style: patch.style !== undefined
      ? mergePathStyle(current.style, asPathStyle(patch.style))
      : current.style,
    data: patch.data ?? current.data,
  })
}

/** One-level style merge: top keys overwrite; nested objects replace as units. */
function mergePathStyle(
  current: GraphPathStyle | undefined,
  patch: GraphPathStyle,
): GraphPathStyle {
  return { ...(current ?? {}), ...patch }
}

/** Normalize zod style bags under exactOptionalPropertyTypes. */
function asPathStyle(raw: object): GraphPathStyle {
  return raw as GraphPathStyle
}

function asShapeNode(raw: {
  id: string
  points: readonly { readonly x: number; readonly y: number }[]
  closed?: boolean | undefined
  label?: string | undefined
  label2?: string | undefined
  tooltip?: string | undefined
  locked?: boolean | undefined
  angle?: number | undefined
  angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
  groupId?: string | undefined
  followHostId?: string | undefined
  layerId?: string | undefined
  alarms?: Array<{
    id: string
    level: Alarm['level']
    message: string
    ts?: string | undefined
  }> | undefined
  style?: GraphShapeNodeStyle | undefined
  data?: Readonly<Record<string, unknown>> | undefined
}): GraphShapeNode {
  const angle = asAngle(raw.angle)
  const angleAnchor = asAngleAnchor(raw.angleAnchor)
  return {
    id: raw.id,
    points: raw.points.map(p => ({ x: p.x, y: p.y })),
    ...(raw.closed !== undefined ? { closed: raw.closed } : {}),
    ...(raw.label !== undefined ? { label: raw.label } : {}),
    ...(raw.label2 !== undefined ? { label2: raw.label2 } : {}),
    ...(raw.tooltip !== undefined ? { tooltip: raw.tooltip } : {}),
    ...(raw.locked !== undefined ? { locked: raw.locked } : {}),
    ...(angle !== undefined ? { angle } : {}),
    ...(angleAnchor !== undefined ? { angleAnchor } : {}),
    ...(raw.groupId !== undefined ? { groupId: raw.groupId } : {}),
    ...(raw.followHostId !== undefined ? { followHostId: raw.followHostId } : {}),
    ...(raw.layerId !== undefined ? { layerId: raw.layerId } : {}),
    ...(raw.alarms !== undefined ? { alarms: raw.alarms.map(asAlarm) } : {}),
    ...(raw.style !== undefined ? { style: asShapeNodeStyle(raw.style) } : {}),
    ...(raw.data !== undefined ? { data: raw.data } : {}),
  }
}

function mergeShapeNode(
  current: GraphShapeNode,
  patch: {
    points?: readonly { readonly x: number; readonly y: number }[] | undefined
    closed?: boolean | undefined
    label?: string | undefined
    label2?: string | undefined
    tooltip?: string | undefined
    locked?: boolean | undefined
    angle?: number | undefined
    angleAnchor?: { readonly u?: number; readonly v?: number } | undefined
    groupId?: string | undefined
    followHostId?: string | null | undefined
    layerId?: string | null | undefined
    alarms?: Array<{
      id: string
      level: Alarm['level']
      message: string
      ts?: string | undefined
    }> | undefined
    style?: GraphShapeNodeStyle | undefined
    data?: Readonly<Record<string, unknown>> | undefined
  },
): GraphShapeNode {
  const followHostId = patch.followHostId === null
    ? undefined
    : (patch.followHostId ?? current.followHostId)
  const layerId = patch.layerId === null
    ? undefined
    : (patch.layerId ?? current.layerId)
  return asShapeNode({
    id: current.id,
    points: patch.points !== undefined
      ? patch.points
      : current.points.map(p => ({ x: p.x, y: p.y })),
    closed: patch.closed ?? current.closed,
    label: patch.label ?? current.label,
    label2: patch.label2 ?? current.label2,
    tooltip: patch.tooltip ?? current.tooltip,
    locked: patch.locked ?? current.locked,
    angle: patch.angle !== undefined ? patch.angle : current.angle,
    angleAnchor: patch.angleAnchor !== undefined
      ? patch.angleAnchor
      : current.angleAnchor,
    groupId: patch.groupId ?? current.groupId,
    followHostId,
    layerId,
    alarms: patch.alarms ?? current.alarms?.map(a => ({
      id: a.id,
      level: a.level,
      message: a.message,
      ...(a.ts !== undefined ? { ts: a.ts } : {}),
    })),
    style: patch.style !== undefined
      ? mergeShapeNodeStyle(current.style, asShapeNodeStyle(patch.style))
      : current.style,
    data: patch.data ?? current.data,
  })
}

/** One-level style merge: top keys overwrite; nested objects replace as units. */
function mergeShapeNodeStyle(
  current: GraphShapeNodeStyle | undefined,
  patch: GraphShapeNodeStyle,
): GraphShapeNodeStyle {
  return { ...(current ?? {}), ...patch }
}

/** Normalize zod style bags under exactOptionalPropertyTypes. */
function asShapeNodeStyle(raw: object): GraphShapeNodeStyle {
  return raw as GraphShapeNodeStyle
}

/**
 * Fail loud when merged path/shapeNode points violate effective shapeKind arity.
 * Effective kind = style.shapeKind ?? `lineto` (after merge).
 */
function assertPathPointsArity(
  element: {
    readonly points: readonly unknown[]
    readonly style?: { readonly shapeKind?: 'lineto' | 'quadto' | 'cubicto' } | undefined
  },
  opLabel: string,
): void {
  const kind = element.style?.shapeKind ?? 'lineto'
  const n = element.points.length
  if (kind === 'lineto') {
    if (n < 2) {
      throw new Error(`${opLabel}: paths require points.length ≥ 2`)
    }
    return
  }
  if (kind === 'quadto') {
    if (n < 3 || n % 2 === 0) {
      throw new Error(
        `${opLabel}: style.shapeKind "quadto" requires an odd points.length ≥ 3`,
      )
    }
    return
  }
  if (n < 4 || n % 3 !== 1) {
    throw new Error(
      `${opLabel}: style.shapeKind "cubicto" requires points.length ≡ 1 (mod 3) and ≥ 4`,
    )
  }
}

/**
 * Fail loud when addEdge endpoints are neither node nor group ids.
 * @param doc - current document.
 * @param from - source endpoint id.
 * @param to - target endpoint id.
 * @param edgeId - edge id for error text.
 */
function assertEdgeEndpointsExist(
  doc: GraphDocument,
  from: string,
  to: string,
  edgeId: string,
): void {
  const nodeIds = new Set(doc.nodes.map(n => n.id))
  const groupIds = new Set((doc.groups ?? []).map(g => g.id))
  for (const [side, id] of [['from', from], ['to', to]] as const) {
    if (nodeIds.has(id) || groupIds.has(id)) continue
    throw new Error(
      `addEdge: edge ${edgeId} ${side} "${id}" is not a node or group id`,
    )
  }
}

function setNodeAlarms(doc: GraphDocument, id: string, alarms: readonly Alarm[]): GraphDocument {
  const index = doc.nodes.findIndex(n => n.id === id)
  if (index < 0) throw new Error(`setAlarms: missing node ${id}`)
  const nodes = doc.nodes.slice()
  const current = nodes[index]!
  nodes[index] = { ...current, alarms: [...alarms] }
  return { ...doc, nodes }
}

function setEdgeAlarms(doc: GraphDocument, id: string, alarms: readonly Alarm[]): GraphDocument {
  const index = doc.edges.findIndex(e => e.id === id)
  if (index < 0) throw new Error(`setAlarms: missing edge ${id}`)
  const edges = doc.edges.slice()
  const current = edges[index]!
  edges[index] = { ...current, alarms: [...alarms] }
  return { ...doc, edges }
}
