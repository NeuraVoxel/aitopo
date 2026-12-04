import type { GraphDocument, GraphNode } from '../../../src/protocol/types.ts'
import type { DemoSample } from '../types.ts'

/** Mark a WebGL catalog sample (paintBackend + group). */
export function webglSample(
  partial: Omit<DemoSample, 'group' | 'paintBackend'> & {
    readonly group?: DemoSample['group']
  },
): DemoSample {
  return {
    ...partial,
    group: 'webgl',
    paintBackend: 'webgl',
  }
}

export function emptyWebglDoc(
  partial: Partial<GraphDocument> & {
    readonly nodes: GraphDocument['nodes']
  },
): GraphDocument {
  return {
    version: 1,
    edges: [],
    groups: [],
    paths: [],
    shapeNodes: [],
    ...partial,
  }
}

export function boxNode(
  id: string,
  x: number,
  y: number,
  opts?: {
    readonly type?: string
    readonly label?: string
    readonly w?: number
    readonly h?: number
    readonly z?: number
    readonly d?: number
    readonly yaw?: number
    readonly groupId?: string
  },
): GraphNode {
  const w = opts?.w ?? 48
  const h = opts?.h ?? 36
  const z = opts?.z ?? 0
  const d = opts?.d ?? Math.max(16, Math.round(h * 0.6))
  return {
    id,
    type: opts?.type ?? 'node',
    label: opts?.label ?? id,
    x,
    y,
    w,
    h,
    pose: { x, y, z, ...(opts?.yaw !== undefined ? { yaw: opts.yaw } : {}) },
    size3: { w, h, d },
    ...(opts?.groupId !== undefined ? { groupId: opts.groupId } : {}),
  }
}
