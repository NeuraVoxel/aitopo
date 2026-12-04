/**
 * Document / pose → three.js scene objects (stable by id).
 */

import type { GraphDocument, GraphNode, GraphPose } from '../../../protocol/types.ts'
import { createBoxMesh } from '../primitives/box.ts'
import { resolveNodeTransform } from '../webgl-renderer.ts'
import type {
  RuntimeMesh,
  RuntimeObject3D,
  RuntimeScene,
  ThreeModule,
} from './types.ts'

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180
}

export interface SceneSync {
  /** Full rebuild from document (nodes as boxes in v1). */
  syncDocument(doc: GraphDocument): void
  /** Pose-only hot path — keeps object identity. */
  updatePose(id: string, pose: GraphPose): void
  /** Stable object lookup for tests / Presenters. */
  getObject(id: string): RuntimeObject3D | undefined
  /** Root scene for pick / render. */
  readonly scene: RuntimeScene
  dispose(): void
}

/**
 * Build a SceneSync bound to a three module.
 */
export function createSceneSync(THREE: ThreeModule): SceneSync {
  const scene = new THREE.Scene()
  const nodes = new Map<string, RuntimeMesh>()
  /** Last synced node snapshot so pose hot path keeps size3 / w / h. */
  const nodeSnap = new Map<string, GraphNode>()

  const applyNodeTransform = (mesh: RuntimeMesh, node: GraphNode): void => {
    const t = resolveNodeTransform(node)
    mesh.position.set(t.x + t.w / 2, t.y + t.h / 2, t.z + t.d / 2)
    mesh.scale.set(t.w, t.h, t.d)
    mesh.rotation.set(degToRad(t.pitch), degToRad(t.roll), degToRad(t.yaw))
    mesh.visible = true
  }

  return {
    scene,
    syncDocument(doc) {
      const seen = new Set<string>()
      for (const node of doc.nodes) {
        seen.add(node.id)
        let mesh = nodes.get(node.id)
        if (mesh === undefined) {
          mesh = createBoxMesh(THREE, node.id)
          scene.add(mesh)
          nodes.set(node.id, mesh)
        }
        nodeSnap.set(node.id, node)
        applyNodeTransform(mesh, node)
      }
      for (const [id, mesh] of nodes) {
        if (!seen.has(id)) {
          scene.remove(mesh)
          mesh.geometry.dispose()
          const mat = mesh.material
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
          else mat.dispose()
          nodes.delete(id)
          nodeSnap.delete(id)
        }
      }
    },
    updatePose(id, pose) {
      const mesh = nodes.get(id)
      const prev = nodeSnap.get(id)
      if (mesh === undefined || prev === undefined) return
      const next: GraphNode = {
        ...prev,
        pose,
        x: pose.x,
        y: pose.y,
      }
      nodeSnap.set(id, next)
      applyNodeTransform(mesh, next)
    },
    getObject(id) {
      return nodes.get(id)
    },
    dispose() {
      for (const mesh of nodes.values()) {
        scene.remove(mesh)
        mesh.geometry.dispose()
        const mat = mesh.material
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
        else mat.dispose()
      }
      nodes.clear()
      nodeSnap.clear()
    },
  }
}
