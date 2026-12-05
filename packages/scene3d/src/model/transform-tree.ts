import { IDENTITY_POSE } from '../protocol/parse.ts'
import type { Pose, SceneFrame } from '../protocol/types.ts'
import { mat4ToPose, multiplyMat4, poseToMat4, type Mat4 } from './math.ts'

const ROOT_FRAME_ID = 'world'

interface FrameNode {
  readonly pose: Pose
  readonly parentId: string | null
}

export class TransformTree {
  private readonly worldMatrices: ReadonlyMap<string, Mat4>

  private constructor(worldMatrices: ReadonlyMap<string, Mat4>) {
    this.worldMatrices = worldMatrices
  }

  static fromFrames(frames: readonly SceneFrame[]): TransformTree {
    const nodes = buildFrameNodes(frames)
    detectCycles(nodes)
    const worldMatrices = computeWorldMatrices(nodes)
    return new TransformTree(worldMatrices)
  }

  worldMatrix(frameId: string): Mat4 {
    const m = this.worldMatrices.get(frameId)
    if (!m) {
      throw new Error(`TransformTree: unknown frame id "${frameId}"`)
    }
    return new Float64Array(m)
  }

  poseInWorld(frameId: string): Pose {
    return mat4ToPose(this.worldMatrix(frameId))
  }
}

function buildFrameNodes(frames: readonly SceneFrame[]): Map<string, FrameNode> {
  if (frames.length === 0) {
    return new Map([[ROOT_FRAME_ID, { pose: IDENTITY_POSE, parentId: null }]])
  }

  const nodes = new Map<string, FrameNode>()

  for (const frame of frames) {
    if (nodes.has(frame.id)) {
      throw new Error(`TransformTree: duplicate frame id "${frame.id}"`)
    }
    nodes.set(frame.id, {
      pose: frame.pose,
      parentId: frame.id === ROOT_FRAME_ID ? null : (frame.parentId ?? ROOT_FRAME_ID),
    })
  }

  if (!nodes.has(ROOT_FRAME_ID)) {
    nodes.set(ROOT_FRAME_ID, { pose: IDENTITY_POSE, parentId: null })
  }

  for (const [id, node] of nodes) {
    if (node.parentId === null) {
      continue
    }
    if (!nodes.has(node.parentId)) {
      throw new Error(`TransformTree: unknown parent frame "${node.parentId}" for "${id}"`)
    }
  }

  return nodes
}

function detectCycles(nodes: ReadonlyMap<string, FrameNode>): void {
  const visiting = new Set<string>()
  const visited = new Set<string>()

  const visit = (id: string): void => {
    if (visited.has(id)) {
      return
    }
    if (visiting.has(id)) {
      throw new Error('TransformTree: cycle in frame parent chain')
    }
    visiting.add(id)
    const node = nodes.get(id)
    if (!node) {
      visiting.delete(id)
      return
    }
    if (node.parentId !== null) {
      visit(node.parentId)
    }
    visiting.delete(id)
    visited.add(id)
  }

  for (const id of nodes.keys()) {
    visit(id)
  }
}

function computeWorldMatrices(nodes: ReadonlyMap<string, FrameNode>): Map<string, Mat4> {
  const cache = new Map<string, Mat4>()

  const resolve = (id: string, stack: string[]): Mat4 => {
    const cached = cache.get(id)
    if (cached) {
      return cached
    }
    if (stack.includes(id)) {
      throw new Error('TransformTree: cycle in frame parent chain')
    }
    const node = nodes.get(id)
    if (!node) {
      throw new Error(`TransformTree: unknown frame id "${id}"`)
    }

    const local = poseToMat4(node.pose)
    let world: Mat4
    if (node.parentId === null) {
      world = local
    } else {
      const parentWorld = resolve(node.parentId, [...stack, id])
      world = multiplyMat4(parentWorld, local)
    }
    cache.set(id, world)
    return world
  }

  for (const id of nodes.keys()) {
    resolve(id, [])
  }

  return cache
}