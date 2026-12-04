/**
 * Compute inverse GraphPatch ops from a pre-apply document snapshot.
 *
 * SubNetwork navigation (`enterSubNetwork` / `exitSubNetwork`) and `setSelection`
 * return an empty array: `applyPatch` leaves the document unchanged for those ops
 * (Network owns selection and stack navigation). Hosts that need them in history
 * should filter or extend outside this helper.
 */

import { applyPatch, type GraphPatch, type GraphPatchOp } from './patch.ts'
import type {
  Alarm,
  GraphDocument,
  GraphEdge,
  GraphGroup,
  GraphNode,
  GraphPath,
  GraphPose,
  GraphShadowStyle,
  GraphShapeNode,
  GraphSize3,
} from './types.ts'

/**
 * Inverse of one op against the document state before that op runs.
 * @param beforeDoc - document prior to `op`.
 * @param op - forward op.
 * @returns one op, several ops (e.g. removeNode restores cascaded edges), or `[]` to skip.
 */
export function invertOp(beforeDoc: GraphDocument, op: GraphPatchOp): GraphPatchOp | GraphPatchOp[] {
  switch (op.op) {
    case 'addNode':
      return { op: 'removeNode', id: op.node.id }
    case 'removeNode': {
      const node = beforeDoc.nodes.find(n => n.id === op.id)
      if (node === undefined) throw new Error(`invert removeNode: missing id ${op.id}`)
      const lostEdges = beforeDoc.edges.filter(e => e.from === op.id || e.to === op.id)
      return [
        { op: 'addNode', node: cloneNode(node) },
        ...lostEdges.map(edge => ({ op: 'addEdge' as const, edge: cloneEdge(edge) })),
      ]
    }
    case 'updateNode': {
      const node = beforeDoc.nodes.find(n => n.id === op.id)
      if (node === undefined) throw new Error(`invert updateNode: missing id ${op.id}`)
      return { op: 'updateNode', id: op.id, patch: invertNodePatch(node, op.patch) }
    }
    case 'addEdge':
      return { op: 'removeEdge', id: op.edge.id }
    case 'removeEdge': {
      const edge = beforeDoc.edges.find(e => e.id === op.id)
      if (edge === undefined) throw new Error(`invert removeEdge: missing id ${op.id}`)
      return { op: 'addEdge', edge: cloneEdge(edge) }
    }
    case 'updateEdge': {
      const edge = beforeDoc.edges.find(e => e.id === op.id)
      if (edge === undefined) throw new Error(`invert updateEdge: missing id ${op.id}`)
      return { op: 'updateEdge', id: op.id, patch: invertEdgePatch(edge, op.patch) }
    }
    case 'addGroup':
      return { op: 'removeGroup', id: op.group.id }
    case 'removeGroup': {
      const group = (beforeDoc.groups ?? []).find(g => g.id === op.id)
      if (group === undefined) throw new Error(`invert removeGroup: missing id ${op.id}`)
      const lostEdges = beforeDoc.edges.filter(e => e.from === op.id || e.to === op.id)
      return [
        { op: 'addGroup', group: cloneGroup(group) },
        ...lostEdges.map(edge => ({ op: 'addEdge' as const, edge: cloneEdge(edge) })),
      ]
    }
    case 'updateGroup': {
      const group = (beforeDoc.groups ?? []).find(g => g.id === op.id)
      if (group === undefined) throw new Error(`invert updateGroup: missing id ${op.id}`)
      return { op: 'updateGroup', id: op.id, patch: invertGroupPatch(group, op.patch) }
    }
    case 'addPath':
      return { op: 'removePath', id: op.path.id }
    case 'removePath': {
      const path = (beforeDoc.paths ?? []).find(p => p.id === op.id)
      if (path === undefined) throw new Error(`invert removePath: missing id ${op.id}`)
      return { op: 'addPath', path: clonePath(path) }
    }
    case 'updatePath': {
      const path = (beforeDoc.paths ?? []).find(p => p.id === op.id)
      if (path === undefined) throw new Error(`invert updatePath: missing id ${op.id}`)
      return { op: 'updatePath', id: op.id, patch: invertPathPatch(path, op.patch) }
    }
    case 'addShapeNode':
      return { op: 'removeShapeNode', id: op.shapeNode.id }
    case 'removeShapeNode': {
      const shapeNode = (beforeDoc.shapeNodes ?? []).find(s => s.id === op.id)
      if (shapeNode === undefined) throw new Error(`invert removeShapeNode: missing id ${op.id}`)
      return { op: 'addShapeNode', shapeNode: cloneShapeNode(shapeNode) }
    }
    case 'updateShapeNode': {
      const shapeNode = (beforeDoc.shapeNodes ?? []).find(s => s.id === op.id)
      if (shapeNode === undefined) throw new Error(`invert updateShapeNode: missing id ${op.id}`)
      return {
        op: 'updateShapeNode',
        id: op.id,
        patch: invertShapeNodePatch(shapeNode, op.patch),
      }
    }
    case 'setAlarms': {
      if (op.target === 'node') {
        const node = beforeDoc.nodes.find(n => n.id === op.elementId)
        if (node === undefined) throw new Error(`invert setAlarms: missing node ${op.elementId}`)
        return {
          op: 'setAlarms',
          elementId: op.elementId,
          target: 'node',
          alarms: cloneAlarms(node.alarms),
        }
      }
      const edge = beforeDoc.edges.find(e => e.id === op.elementId)
      if (edge === undefined) throw new Error(`invert setAlarms: missing edge ${op.elementId}`)
      return {
        op: 'setAlarms',
        elementId: op.elementId,
        target: 'edge',
        alarms: cloneAlarms(edge.alarms),
      }
    }
    case 'setViewport': {
      if (beforeDoc.viewport === undefined) return []
      return { op: 'setViewport', viewport: { ...beforeDoc.viewport } }
    }
    case 'setSelection':
    case 'enterSubNetwork':
    case 'exitSubNetwork':
      return []
    default: {
      const _exhaustive: never = op
      throw new Error(`unhandled invert op: ${JSON.stringify(_exhaustive)}`)
    }
  }
}

/**
 * Inverse ops for a whole patch (reverse order, each against its pre-op doc).
 * @param beforeDoc - document prior to the patch.
 * @param patch - forward patch.
 * @returns inverse ops (may be empty when every forward op is skipped).
 */
export function invertPatch(beforeDoc: GraphDocument, patch: GraphPatch): GraphPatchOp[] {
  // Independent updateNode-only batch: invert against the pre-apply doc with a
  // node id index. Avoids N× applyPatch (each structuredClone) on OCC-scale moves.
  const independentNodeUpdates = asIndependentUpdateNodeBatch(patch.ops)
  if (independentNodeUpdates !== undefined) {
    const nodeById = new Map(beforeDoc.nodes.map(node => [node.id, node]))
    const out: GraphPatchOp[] = []
    for (let i = independentNodeUpdates.length - 1; i >= 0; i -= 1) {
      const op = independentNodeUpdates[i]!
      const node = nodeById.get(op.id)
      if (node === undefined) throw new Error(`invert updateNode: missing id ${op.id}`)
      out.push({ op: 'updateNode', id: op.id, patch: invertNodePatch(node, op.patch) })
    }
    return out
  }

  let doc = beforeDoc
  const perOp: GraphPatchOp[][] = []
  for (const op of patch.ops) {
    perOp.push(asOpList(invertOp(doc, op)))
    doc = applyPatch(doc, { ops: [op] })
  }
  const out: GraphPatchOp[] = []
  for (let i = perOp.length - 1; i >= 0; i--) {
    out.push(...perOp[i]!)
  }
  return out
}

type UpdateNodeOp = Extract<GraphPatchOp, { op: 'updateNode' }>

/**
 * @returns the ops when every op is updateNode on a distinct id; otherwise undefined.
 */
function asIndependentUpdateNodeBatch(
  ops: readonly GraphPatchOp[],
): readonly UpdateNodeOp[] | undefined {
  if (ops.length === 0) return undefined
  const seen = new Set<string>()
  for (const op of ops) {
    if (op.op !== 'updateNode') return undefined
    if (seen.has(op.id)) return undefined
    seen.add(op.id)
  }
  return ops as readonly UpdateNodeOp[]
}

function asOpList(inv: GraphPatchOp | GraphPatchOp[]): GraphPatchOp[] {
  return Array.isArray(inv) ? inv : [inv]
}

type UpdateNodePatch = Extract<GraphPatchOp, { op: 'updateNode' }>['patch']
type UpdateEdgePatch = Extract<GraphPatchOp, { op: 'updateEdge' }>['patch']
type UpdateGroupPatch = Extract<GraphPatchOp, { op: 'updateGroup' }>['patch']
type UpdatePathPatch = Extract<GraphPatchOp, { op: 'updatePath' }>['patch']
type UpdateShapeNodePatch = Extract<GraphPatchOp, { op: 'updateShapeNode' }>['patch']

function invertNodePatch(node: GraphNode, patch: UpdateNodePatch): UpdateNodePatch {
  const inv: UpdateNodePatch = {}
  if (patch.type !== undefined) inv.type = node.type
  if (patch.label !== undefined) inv.label = node.label
  if (patch.label2 !== undefined && node.label2 !== undefined) inv.label2 = node.label2
  if (patch.icon !== undefined && node.icon !== undefined) inv.icon = node.icon
  if (patch.vectorImage !== undefined && node.vectorImage !== undefined) {
    inv.vectorImage = node.vectorImage
  }
  if (patch.tooltip !== undefined && node.tooltip !== undefined) inv.tooltip = node.tooltip
  if (patch.status !== undefined && node.status !== undefined) inv.status = node.status
  if (patch.x !== undefined && node.x !== undefined) inv.x = node.x
  if (patch.y !== undefined && node.y !== undefined) inv.y = node.y
  if (patch.w !== undefined && node.w !== undefined) inv.w = node.w
  if (patch.h !== undefined && node.h !== undefined) inv.h = node.h
  if (patch.pose !== undefined) {
    // Before had no pose → clear with null (same pattern as followHostId).
    inv.pose = node.pose !== undefined ? clonePose(node.pose) : null
    // Pose apply mirrors into x/y — restore planar fields even when omitted from patch.
    if (node.x !== undefined) inv.x = node.x
    if (node.y !== undefined) inv.y = node.y
  }
  if (patch.size3 !== undefined) {
    inv.size3 = node.size3 !== undefined ? cloneSize3(node.size3) : null
  }
  // angle omitted ≡ 0; anchor omitted ≡ center — restore the resolved default.
  if (patch.angle !== undefined) inv.angle = node.angle ?? 0
  if (patch.angleAnchor !== undefined) {
    inv.angleAnchor = node.angleAnchor !== undefined
      ? { u: node.angleAnchor.u, v: node.angleAnchor.v }
      : { u: 0.5, v: 0.5 }
  }
  if (patch.parentId !== undefined && node.parentId !== undefined) inv.parentId = node.parentId
  if (patch.groupId !== undefined) inv.groupId = node.groupId ?? null
  if (patch.networkId !== undefined && node.networkId !== undefined) inv.networkId = node.networkId
  if (patch.locked !== undefined && node.locked !== undefined) inv.locked = node.locked
  if (patch.followHostId !== undefined) inv.followHostId = node.followHostId ?? null
  if (patch.layerId !== undefined) inv.layerId = node.layerId ?? null
  if (patch.alarms !== undefined) inv.alarms = cloneAlarms(node.alarms)
  if (patch.style !== undefined && node.style !== undefined) {
    inv.style = cloneNodeStyle(node.style)
  }
  if (patch.data !== undefined && node.data !== undefined) inv.data = { ...node.data }
  return inv
}

function invertEdgePatch(edge: GraphEdge, patch: UpdateEdgePatch): UpdateEdgePatch {
  const inv: UpdateEdgePatch = {}
  if (patch.from !== undefined) inv.from = edge.from
  if (patch.to !== undefined) inv.to = edge.to
  if (patch.kind !== undefined && edge.kind !== undefined) inv.kind = edge.kind
  if (patch.waypoints !== undefined) {
    inv.waypoints = edge.waypoints !== undefined
      ? edge.waypoints.map(p => ({ x: p.x, y: p.y }))
      : []
  }
  if (patch.shapePoints !== undefined) {
    inv.shapePoints = edge.shapePoints !== undefined
      ? edge.shapePoints.map(p => ({ x: p.x, y: p.y }))
      : []
  }
  if (patch.fromAnchor !== undefined && edge.fromAnchor !== undefined) inv.fromAnchor = edge.fromAnchor
  if (patch.toAnchor !== undefined && edge.toAnchor !== undefined) inv.toAnchor = edge.toAnchor
  if (patch.fromOutset !== undefined && edge.fromOutset !== undefined) inv.fromOutset = edge.fromOutset
  if (patch.toOutset !== undefined && edge.toOutset !== undefined) inv.toOutset = edge.toOutset
  if (patch.label !== undefined && edge.label !== undefined) inv.label = edge.label
  if (patch.label2 !== undefined && edge.label2 !== undefined) inv.label2 = edge.label2
  if (patch.tooltip !== undefined && edge.tooltip !== undefined) inv.tooltip = edge.tooltip
  if (patch.layerId !== undefined) inv.layerId = edge.layerId ?? null
  if (patch.alarms !== undefined) inv.alarms = cloneAlarms(edge.alarms)
  if (patch.style !== undefined && edge.style !== undefined) {
    inv.style = cloneEdgeStyle(edge.style)
  }
  if (patch.data !== undefined && edge.data !== undefined) inv.data = { ...edge.data }
  return inv
}

function invertGroupPatch(group: GraphGroup, patch: UpdateGroupPatch): UpdateGroupPatch {
  const inv: UpdateGroupPatch = {}
  if (patch.label !== undefined) inv.label = group.label
  if (patch.label2 !== undefined && group.label2 !== undefined) inv.label2 = group.label2
  if (patch.tooltip !== undefined && group.tooltip !== undefined) inv.tooltip = group.tooltip
  if (patch.memberIds !== undefined) inv.memberIds = [...group.memberIds]
  if (patch.parentId !== undefined && group.parentId !== undefined) inv.parentId = group.parentId
  if (patch.expanded !== undefined) inv.expanded = group.expanded === true
  if (patch.kind !== undefined && group.kind !== undefined) inv.kind = group.kind
  if (patch.x !== undefined && group.x !== undefined) inv.x = group.x
  if (patch.y !== undefined && group.y !== undefined) inv.y = group.y
  if (patch.w !== undefined && group.w !== undefined) inv.w = group.w
  if (patch.h !== undefined && group.h !== undefined) inv.h = group.h
  if (patch.pose !== undefined) {
    // Before had no pose → clear with null (same pattern as followHostId).
    inv.pose = group.pose !== undefined ? clonePose(group.pose) : null
    if (group.x !== undefined) inv.x = group.x
    if (group.y !== undefined) inv.y = group.y
  }
  if (patch.size3 !== undefined) {
    inv.size3 = group.size3 !== undefined ? cloneSize3(group.size3) : null
  }
  if (patch.locked !== undefined) inv.locked = group.locked === true
  // angle omitted ≡ 0; anchor omitted ≡ center — restore the resolved default.
  if (patch.angle !== undefined) inv.angle = group.angle ?? 0
  if (patch.angleAnchor !== undefined) {
    inv.angleAnchor = group.angleAnchor !== undefined
      ? { u: group.angleAnchor.u, v: group.angleAnchor.v }
      : { u: 0.5, v: 0.5 }
  }
  if (patch.followHostId !== undefined) inv.followHostId = group.followHostId ?? null
  if (patch.layerId !== undefined) inv.layerId = group.layerId ?? null
  if (patch.icon !== undefined && group.icon !== undefined) inv.icon = group.icon
  if (patch.alarms !== undefined) inv.alarms = cloneAlarms(group.alarms)
  if (patch.style !== undefined && group.style !== undefined) {
    inv.style = cloneGroupStyle(group.style)
  }
  if (patch.data !== undefined && group.data !== undefined) inv.data = { ...group.data }
  return inv
}

function invertPathPatch(path: GraphPath, patch: UpdatePathPatch): UpdatePathPatch {
  const inv: UpdatePathPatch = {}
  if (patch.points !== undefined) {
    inv.points = path.points.map(p => ({ x: p.x, y: p.y }))
  }
  // Booleans: omitted ≡ false (open / unlocked). Mirror group expanded/locked invert.
  if (patch.closed !== undefined) inv.closed = path.closed === true
  if (patch.locked !== undefined) inv.locked = path.locked === true
  // angle omitted ≡ 0; anchor omitted ≡ center — restore the resolved default.
  if (patch.angle !== undefined) inv.angle = path.angle ?? 0
  if (patch.angleAnchor !== undefined) {
    inv.angleAnchor = path.angleAnchor !== undefined
      ? { u: path.angleAnchor.u, v: path.angleAnchor.v }
      : { u: 0.5, v: 0.5 }
  }
  if (patch.label !== undefined && path.label !== undefined) inv.label = path.label
  if (patch.tooltip !== undefined && path.tooltip !== undefined) inv.tooltip = path.tooltip
  if (patch.followHostId !== undefined) inv.followHostId = path.followHostId ?? null
  if (patch.layerId !== undefined) inv.layerId = path.layerId ?? null
  if (patch.style !== undefined && path.style !== undefined) {
    inv.style = clonePathStyle(path.style)
  }
  if (patch.data !== undefined && path.data !== undefined) inv.data = { ...path.data }
  return inv
}

function invertShapeNodePatch(
  shapeNode: GraphShapeNode,
  patch: UpdateShapeNodePatch,
): UpdateShapeNodePatch {
  const inv: UpdateShapeNodePatch = {}
  if (patch.points !== undefined) {
    inv.points = shapeNode.points.map(p => ({ x: p.x, y: p.y }))
  }
  // closed: omitted ≡ closed (true) for ShapeNode — opposite of Path.
  if (patch.closed !== undefined) inv.closed = shapeNode.closed !== false
  // locked: omitted ≡ false (unlocked). Mirror group/path locked invert.
  if (patch.locked !== undefined) inv.locked = shapeNode.locked === true
  // angle omitted ≡ 0; anchor omitted ≡ center — restore the resolved default.
  if (patch.angle !== undefined) inv.angle = shapeNode.angle ?? 0
  if (patch.angleAnchor !== undefined) {
    inv.angleAnchor = shapeNode.angleAnchor !== undefined
      ? { u: shapeNode.angleAnchor.u, v: shapeNode.angleAnchor.v }
      : { u: 0.5, v: 0.5 }
  }
  if (patch.label !== undefined && shapeNode.label !== undefined) inv.label = shapeNode.label
  if (patch.label2 !== undefined && shapeNode.label2 !== undefined) inv.label2 = shapeNode.label2
  if (patch.tooltip !== undefined && shapeNode.tooltip !== undefined) {
    inv.tooltip = shapeNode.tooltip
  }
  if (patch.groupId !== undefined && shapeNode.groupId !== undefined) {
    inv.groupId = shapeNode.groupId
  }
  if (patch.followHostId !== undefined) inv.followHostId = shapeNode.followHostId ?? null
  if (patch.layerId !== undefined) inv.layerId = shapeNode.layerId ?? null
  if (patch.alarms !== undefined) inv.alarms = cloneAlarms(shapeNode.alarms)
  if (patch.style !== undefined && shapeNode.style !== undefined) {
    inv.style = cloneShapeNodeStyle(shapeNode.style)
  }
  if (patch.data !== undefined && shapeNode.data !== undefined) inv.data = { ...shapeNode.data }
  return inv
}

type PatchNode = Extract<GraphPatchOp, { op: 'addNode' }>['node']
type PatchEdge = Extract<GraphPatchOp, { op: 'addEdge' }>['edge']
type PatchGroup = Extract<GraphPatchOp, { op: 'addGroup' }>['group']
type PatchPath = Extract<GraphPatchOp, { op: 'addPath' }>['path']
type PatchShapeNode = Extract<GraphPatchOp, { op: 'addShapeNode' }>['shapeNode']

function cloneAlarms(alarms: readonly Alarm[] | undefined): NonNullable<PatchNode['alarms']> {
  if (alarms === undefined) return []
  return alarms.map(a => (a.ts === undefined
    ? { id: a.id, level: a.level, message: a.message }
    : { id: a.id, level: a.level, message: a.message, ts: a.ts }))
}

function clonePose(pose: GraphPose): GraphPose {
  return {
    x: pose.x,
    y: pose.y,
    z: pose.z,
    ...(pose.yaw !== undefined ? { yaw: pose.yaw } : {}),
    ...(pose.pitch !== undefined ? { pitch: pose.pitch } : {}),
    ...(pose.roll !== undefined ? { roll: pose.roll } : {}),
  }
}

function cloneSize3(size3: GraphSize3): GraphSize3 {
  return { w: size3.w, h: size3.h, d: size3.d }
}

function cloneNode(node: GraphNode): PatchNode {
  return {
    id: node.id,
    type: node.type,
    label: node.label,
    ...(node.label2 !== undefined ? { label2: node.label2 } : {}),
    ...(node.icon !== undefined ? { icon: node.icon } : {}),
    ...(node.vectorImage !== undefined ? { vectorImage: node.vectorImage } : {}),
    ...(node.tooltip !== undefined ? { tooltip: node.tooltip } : {}),
    ...(node.status !== undefined ? { status: node.status } : {}),
    ...(node.x !== undefined ? { x: node.x } : {}),
    ...(node.y !== undefined ? { y: node.y } : {}),
    ...(node.w !== undefined ? { w: node.w } : {}),
    ...(node.h !== undefined ? { h: node.h } : {}),
    ...(node.pose !== undefined ? { pose: clonePose(node.pose) } : {}),
    ...(node.size3 !== undefined ? { size3: cloneSize3(node.size3) } : {}),
    ...(node.angle !== undefined ? { angle: node.angle } : {}),
    ...(node.angleAnchor !== undefined
      ? { angleAnchor: { u: node.angleAnchor.u, v: node.angleAnchor.v } }
      : {}),
    ...(node.parentId !== undefined ? { parentId: node.parentId } : {}),
    ...(node.groupId !== undefined ? { groupId: node.groupId } : {}),
    ...(node.networkId !== undefined ? { networkId: node.networkId } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    ...(node.followHostId !== undefined ? { followHostId: node.followHostId } : {}),
    ...(node.layerId !== undefined ? { layerId: node.layerId } : {}),
    ...(node.alarms !== undefined ? { alarms: cloneAlarms(node.alarms) } : {}),
    ...(node.style !== undefined ? { style: cloneNodeStyle(node.style) } : {}),
    ...(node.data !== undefined ? { data: { ...node.data } } : {}),
  }
}

function cloneShadow(
  shadow: GraphShadowStyle | null | undefined,
): { shadow: GraphShadowStyle | null } | Record<string, never> {
  if (shadow === null) return { shadow: null }
  if (shadow === undefined) return {}
  return { shadow: { ...shadow } }
}

function cloneNodeStyle(style: NonNullable<GraphNode['style']>): NonNullable<PatchNode['style']> {
  const { strokeDash, label, label2, tooltip, alarm, select, hover, shadow, ...rest } = style
  return {
    ...rest,
    ...(strokeDash !== undefined ? { strokeDash: [...strokeDash] } : {}),
    ...(label !== undefined ? { label: { ...label } } : {}),
    ...(label2 !== undefined ? { label2: { ...label2 } } : {}),
    ...(tooltip !== undefined ? { tooltip: { ...tooltip } } : {}),
    ...(alarm !== undefined ? { alarm: { ...alarm } } : {}),
    ...(select !== undefined ? { select: { ...select } } : {}),
    ...(hover !== undefined ? { hover: { ...hover } } : {}),
    ...cloneShadow(shadow),
  }
}

function cloneEdge(edge: GraphEdge): PatchEdge {
  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    ...(edge.kind !== undefined ? { kind: edge.kind } : {}),
    ...(edge.waypoints !== undefined
      ? { waypoints: edge.waypoints.map(p => ({ x: p.x, y: p.y })) }
      : {}),
    ...(edge.shapePoints !== undefined
      ? { shapePoints: edge.shapePoints.map(p => ({ x: p.x, y: p.y })) }
      : {}),
    ...(edge.fromAnchor !== undefined ? { fromAnchor: edge.fromAnchor } : {}),
    ...(edge.toAnchor !== undefined ? { toAnchor: edge.toAnchor } : {}),
    ...(edge.fromOutset !== undefined ? { fromOutset: edge.fromOutset } : {}),
    ...(edge.toOutset !== undefined ? { toOutset: edge.toOutset } : {}),
    ...(edge.label !== undefined ? { label: edge.label } : {}),
    ...(edge.label2 !== undefined ? { label2: edge.label2 } : {}),
    ...(edge.tooltip !== undefined ? { tooltip: edge.tooltip } : {}),
    ...(edge.layerId !== undefined ? { layerId: edge.layerId } : {}),
    ...(edge.alarms !== undefined ? { alarms: cloneAlarms(edge.alarms) } : {}),
    ...(edge.style !== undefined ? { style: cloneEdgeStyle(edge.style) } : {}),
    ...(edge.data !== undefined ? { data: { ...edge.data } } : {}),
  }
}

function cloneEdgeStyle(style: NonNullable<GraphEdge['style']>): NonNullable<PatchEdge['style']> {
  const { strokeDash, arrow, label, label2, tooltip, select, hover, ...rest } = style
  return {
    ...rest,
    ...(strokeDash !== undefined ? { strokeDash: [...strokeDash] } : {}),
    ...(arrow !== undefined ? { arrow: { ...arrow } } : {}),
    ...(label !== undefined ? { label: { ...label } } : {}),
    ...(label2 !== undefined ? { label2: { ...label2 } } : {}),
    ...(tooltip !== undefined ? { tooltip: { ...tooltip } } : {}),
    ...(select !== undefined ? { select: { ...select } } : {}),
    ...(hover !== undefined ? { hover: { ...hover } } : {}),
  }
}

function cloneGroup(group: GraphGroup): PatchGroup {
  return {
    id: group.id,
    label: group.label,
    memberIds: [...group.memberIds],
    ...(group.kind !== undefined ? { kind: group.kind } : {}),
    ...(group.label2 !== undefined ? { label2: group.label2 } : {}),
    ...(group.tooltip !== undefined ? { tooltip: group.tooltip } : {}),
    ...(group.parentId !== undefined ? { parentId: group.parentId } : {}),
    ...(group.expanded !== undefined ? { expanded: group.expanded } : {}),
    ...(group.x !== undefined ? { x: group.x } : {}),
    ...(group.y !== undefined ? { y: group.y } : {}),
    ...(group.w !== undefined ? { w: group.w } : {}),
    ...(group.h !== undefined ? { h: group.h } : {}),
    ...(group.pose !== undefined ? { pose: clonePose(group.pose) } : {}),
    ...(group.size3 !== undefined ? { size3: cloneSize3(group.size3) } : {}),
    ...(group.angle !== undefined ? { angle: group.angle } : {}),
    ...(group.angleAnchor !== undefined
      ? { angleAnchor: { u: group.angleAnchor.u, v: group.angleAnchor.v } }
      : {}),
    ...(group.locked !== undefined ? { locked: group.locked } : {}),
    ...(group.followHostId !== undefined ? { followHostId: group.followHostId } : {}),
    ...(group.layerId !== undefined ? { layerId: group.layerId } : {}),
    ...(group.icon !== undefined ? { icon: group.icon } : {}),
    ...(group.alarms !== undefined ? { alarms: cloneAlarms(group.alarms) } : {}),
    ...(group.style !== undefined ? { style: cloneGroupStyle(group.style) } : {}),
    ...(group.data !== undefined ? { data: { ...group.data } } : {}),
  }
}

function cloneGroupStyle(style: NonNullable<GraphGroup['style']>): NonNullable<PatchGroup['style']> {
  const { strokeDash, label, label2, tooltip, select, hover, shadow, ...rest } = style
  return {
    ...rest,
    ...(strokeDash !== undefined ? { strokeDash: [...strokeDash] } : {}),
    ...(label !== undefined ? { label: { ...label } } : {}),
    ...(label2 !== undefined ? { label2: { ...label2 } } : {}),
    ...(tooltip !== undefined ? { tooltip: { ...tooltip } } : {}),
    ...(select !== undefined ? { select: { ...select } } : {}),
    ...(hover !== undefined ? { hover: { ...hover } } : {}),
    ...cloneShadow(shadow),
  }
}

function clonePath(path: GraphPath): PatchPath {
  return {
    id: path.id,
    points: path.points.map(p => ({ x: p.x, y: p.y })),
    ...(path.closed !== undefined ? { closed: path.closed } : {}),
    ...(path.label !== undefined ? { label: path.label } : {}),
    ...(path.tooltip !== undefined ? { tooltip: path.tooltip } : {}),
    ...(path.locked !== undefined ? { locked: path.locked } : {}),
    ...(path.angle !== undefined ? { angle: path.angle } : {}),
    ...(path.angleAnchor !== undefined
      ? { angleAnchor: { u: path.angleAnchor.u, v: path.angleAnchor.v } }
      : {}),
    ...(path.followHostId !== undefined ? { followHostId: path.followHostId } : {}),
    ...(path.layerId !== undefined ? { layerId: path.layerId } : {}),
    ...(path.style !== undefined ? { style: clonePathStyle(path.style) } : {}),
    ...(path.data !== undefined ? { data: { ...path.data } } : {}),
  }
}

function clonePathStyle(style: NonNullable<GraphPath['style']>): NonNullable<PatchPath['style']> {
  const { strokeDash, label, select, hover, ...rest } = style
  return {
    ...rest,
    ...(strokeDash !== undefined ? { strokeDash: [...strokeDash] } : {}),
    ...(label !== undefined ? { label: { ...label } } : {}),
    ...(select !== undefined ? { select: { ...select } } : {}),
    ...(hover !== undefined ? { hover: { ...hover } } : {}),
  }
}

function cloneShapeNode(shapeNode: GraphShapeNode): PatchShapeNode {
  return {
    id: shapeNode.id,
    points: shapeNode.points.map(p => ({ x: p.x, y: p.y })),
    ...(shapeNode.closed !== undefined ? { closed: shapeNode.closed } : {}),
    ...(shapeNode.label !== undefined ? { label: shapeNode.label } : {}),
    ...(shapeNode.label2 !== undefined ? { label2: shapeNode.label2 } : {}),
    ...(shapeNode.tooltip !== undefined ? { tooltip: shapeNode.tooltip } : {}),
    ...(shapeNode.locked !== undefined ? { locked: shapeNode.locked } : {}),
    ...(shapeNode.angle !== undefined ? { angle: shapeNode.angle } : {}),
    ...(shapeNode.angleAnchor !== undefined
      ? { angleAnchor: { u: shapeNode.angleAnchor.u, v: shapeNode.angleAnchor.v } }
      : {}),
    ...(shapeNode.groupId !== undefined ? { groupId: shapeNode.groupId } : {}),
    ...(shapeNode.followHostId !== undefined ? { followHostId: shapeNode.followHostId } : {}),
    ...(shapeNode.layerId !== undefined ? { layerId: shapeNode.layerId } : {}),
    ...(shapeNode.alarms !== undefined ? { alarms: cloneAlarms(shapeNode.alarms) } : {}),
    ...(shapeNode.style !== undefined ? { style: cloneShapeNodeStyle(shapeNode.style) } : {}),
    ...(shapeNode.data !== undefined ? { data: { ...shapeNode.data } } : {}),
  }
}

function cloneShapeNodeStyle(
  style: NonNullable<GraphShapeNode['style']>,
): NonNullable<PatchShapeNode['style']> {
  const { strokeDash, label, select, hover, ...rest } = style
  return {
    ...rest,
    ...(strokeDash !== undefined ? { strokeDash: [...strokeDash] } : {}),
    ...(label !== undefined ? { label: { ...label } } : {}),
    ...(select !== undefined ? { select: { ...select } } : {}),
    ...(hover !== undefined ? { hover: { ...hover } } : {}),
  }
}
