/**
 * WebGL paint backend (three.js) for RenderMode `'3d'`.
 *
 * Root canvas → WebGL scene (Cube nodes, Tube/line edges).
 * Overlay canvas → Canvas2D chrome (selection / hover / handles).
 * Document ids are stored on mesh `userData.aitopoId` for later raycast hit.
 */

import * as THREE from 'three'
import type { Point, Rect } from '../../geom.ts'
import type {
  GraphCamera3,
  GraphEdge,
  GraphGroup,
  GraphNode,
  GraphPath,
  GraphShapeNode,
} from '../../protocol/types.ts'
import type { AttachmentPaintOp } from '../../ui/attachment/types.ts'
import type { DebugElementBounds } from '../debug-bounds.ts'
import type {
  EdgePaintView,
  FrameDirty,
  GroupPaintView,
  NodePaintView,
  OverlayRotation,
  PathPaintView,
  Renderer,
  ViewportState,
} from '../canvas2d.ts'

const DEFAULT_NODE_EXTENT = 50
const DEFAULT_DEPTH_FROM_H = (h: number | undefined): number => h ?? DEFAULT_NODE_EXTENT

export interface WebGLRendererOptions {
  readonly root: HTMLCanvasElement
  readonly overlay: HTMLCanvasElement
  readonly debugPaintRects?: boolean
}

/**
 * Resolve node world transform from pose / size3 with 2D fallbacks.
 */
export function resolveNodeTransform(node: GraphNode): {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly yaw: number
  readonly pitch: number
  readonly roll: number
  readonly w: number
  readonly h: number
  readonly d: number
} {
  const w = node.size3?.w ?? node.w ?? DEFAULT_NODE_EXTENT
  const h = node.size3?.h ?? node.h ?? DEFAULT_NODE_EXTENT
  const d = node.size3?.d ?? DEFAULT_DEPTH_FROM_H(node.h ?? node.size3?.h)
  if (node.pose !== undefined) {
    return {
      x: node.pose.x,
      y: node.pose.y,
      z: node.pose.z,
      yaw: node.pose.yaw ?? 0,
      pitch: node.pose.pitch ?? 0,
      roll: node.pose.roll ?? 0,
      w,
      h,
      d,
    }
  }
  return {
    x: node.x ?? 0,
    y: node.y ?? 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    w,
    h,
    d,
  }
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180
}

/**
 * three.js WebGL renderer implementing the shared {@link Renderer} contract.
 */
export class WebGLRenderer implements Renderer {
  private readonly overlay: HTMLCanvasElement
  private readonly overlayCtx: CanvasRenderingContext2D
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly gl: THREE.WebGLRenderer
  private readonly nodeMeshes = new Map<string, THREE.Mesh>()
  private readonly edgeLines = new Map<string, THREE.Line>()
  private readonly groupBoxes = new Map<string, THREE.Line>()
  private viewport: ViewportState = { x: 0, y: 0, zoom: 1, width: 1, height: 1 }
  private seenNodes = new Set<string>()
  private seenEdges = new Set<string>()
  private seenGroups = new Set<string>()
  private disposed = false
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointerNdc = new THREE.Vector2()
  private sessionCamera3: GraphCamera3 | undefined

  constructor(options: WebGLRendererOptions) {
    this.overlay = options.overlay
    const overlayCtx = options.overlay.getContext('2d')
    if (!overlayCtx) throw new Error('WebGLRenderer: overlay canvas 2d context unavailable')
    this.overlayCtx = overlayCtx

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100000)
    this.camera.position.set(0, -800, 600)
    this.camera.up.set(0, 0, 1)
    this.camera.lookAt(0, 0, 0)

    this.gl = new THREE.WebGLRenderer({
      canvas: options.root,
      antialias: true,
      alpha: false,
    })
    this.gl.setClearColor(0xffffff, 1)
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.85))
    const key = new THREE.DirectionalLight(0xffffff, 0.55)
    key.position.set(200, -300, 400)
    this.scene.add(key)
  }

  /** Prefer session/doc camera3 when Network is in 3D mode. */
  setCamera3(camera: GraphCamera3 | undefined): void {
    this.sessionCamera3 = camera
  }

  beginFrame(viewport: ViewportState, _dirty: FrameDirty): void {
    this.viewport = viewport
    this.seenNodes = new Set()
    this.seenEdges = new Set()
    this.seenGroups = new Set()
    const w = Math.max(1, viewport.width)
    const h = Math.max(1, viewport.height)
    this.gl.setSize(w, h, false)
    this.camera.aspect = w / h
    const fov = this.sessionCamera3?.fov ?? 50
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
    if (this.sessionCamera3 !== undefined) {
      const c = this.sessionCamera3
      this.camera.position.set(c.position.x, c.position.y, c.position.z)
      if (c.up !== undefined) this.camera.up.set(c.up.x, c.up.y, c.up.z)
      else this.camera.up.set(0, 0, 1)
      this.camera.lookAt(c.target.x, c.target.y, c.target.z)
    } else {
      // Fallback: map 2D pan/zoom into a simple elevated framing.
      const zoom = Math.max(viewport.zoom, 1e-6)
      this.camera.position.set(
        viewport.x + w / (2 * zoom),
        viewport.y + h / (2 * zoom),
        800 / zoom,
      )
      this.camera.up.set(0, 0, 1)
      this.camera.lookAt(
        viewport.x + w / (2 * zoom),
        viewport.y + h / (2 * zoom),
        0,
      )
    }
    this.overlayCtx.setTransform(1, 0, 0, 1, 0, 0)
    this.overlayCtx.clearRect(0, 0, this.overlay.width, this.overlay.height)
    this.overlayCtx.setTransform(
      viewport.zoom,
      0,
      0,
      viewport.zoom,
      -viewport.x * viewport.zoom,
      -viewport.y * viewport.zoom,
    )
  }

  drawNode(node: GraphNode, view: NodePaintView): void {
    this.seenNodes.add(node.id)
    const t = resolveNodeTransform(node)
    let mesh = this.nodeMeshes.get(node.id)
    if (mesh === undefined) {
      const geom = new THREE.BoxGeometry(1, 1, 1)
      const mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        transparent: view.alpha < 1,
        opacity: view.alpha,
      })
      mesh = new THREE.Mesh(geom, mat)
      mesh.userData.aitopoId = node.id
      mesh.userData.aitopoKind = 'node'
      this.scene.add(mesh)
      this.nodeMeshes.set(node.id, mesh)
    }
    mesh.visible = true
    mesh.position.set(t.x + t.w / 2, t.y + t.h / 2, t.z + t.d / 2)
    mesh.scale.set(t.w, t.h, t.d)
    mesh.rotation.set(degToRad(t.pitch), degToRad(t.roll), degToRad(t.yaw))
    const mat = mesh.material
    if (mat instanceof THREE.MeshLambertMaterial) {
      mat.opacity = view.alpha
      mat.transparent = view.alpha < 1
      if (view.selected) mat.color.set(0x3b82f6)
      else mat.color.set(0xffffff)
    }
  }

  drawEdge(edge: GraphEdge, view: EdgePaintView): void {
    this.seenEdges.add(edge.id)
    const points = view.points !== undefined && view.points.length >= 2
      ? view.points
      : [view.from, view.to]
    const positions = new Float32Array(points.length * 3)
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i]!
      positions[i * 3] = p.x
      positions[i * 3 + 1] = p.y
      positions[i * 3 + 2] = 0
    }
    let line = this.edgeLines.get(edge.id)
    if (line === undefined) {
      const geom = new THREE.BufferGeometry()
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      const mat = new THREE.LineBasicMaterial({ color: view.stroke || '#94a3b8' })
      line = new THREE.Line(geom, mat)
      line.userData.aitopoId = edge.id
      line.userData.aitopoKind = 'edge'
      this.scene.add(line)
      this.edgeLines.set(edge.id, line)
    } else {
      const attr = line.geometry.getAttribute('position')
      if (attr === undefined || attr.count !== points.length) {
        line.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      } else {
        ;(attr.array as Float32Array).set(positions)
        attr.needsUpdate = true
      }
    }
    line.visible = true
  }

  drawGroup(group: GraphGroup, view: GroupPaintView): void {
    this.seenGroups.add(group.id)
    const b = view.bandBounds
    const corners = [
      new THREE.Vector3(b.x, b.y, 0),
      new THREE.Vector3(b.x + b.width, b.y, 0),
      new THREE.Vector3(b.x + b.width, b.y + b.height, 0),
      new THREE.Vector3(b.x, b.y + b.height, 0),
      new THREE.Vector3(b.x, b.y, 0),
    ]
    let box = this.groupBoxes.get(group.id)
    if (box === undefined) {
      const geom = new THREE.BufferGeometry().setFromPoints(corners)
      const mat = new THREE.LineBasicMaterial({ color: view.stroke || '#64748b' })
      box = new THREE.Line(geom, mat)
      box.userData.aitopoId = group.id
      box.userData.aitopoKind = 'group'
      this.scene.add(box)
      this.groupBoxes.set(group.id, box)
    } else {
      box.geometry.setFromPoints(corners)
    }
    box.visible = true
  }

  drawPath(_path: GraphPath, _view: PathPaintView): void {
    /* v1: paths deferred in 3D */
  }

  drawShapeNode(_shapeNode: GraphShapeNode, _view: PathPaintView): void {
    /* v1: shape nodes deferred in 3D */
  }

  endFrame(): void {
    for (const [id, mesh] of this.nodeMeshes) {
      if (!this.seenNodes.has(id)) mesh.visible = false
    }
    for (const [id, line] of this.edgeLines) {
      if (!this.seenEdges.has(id)) line.visible = false
    }
    for (const [id, box] of this.groupBoxes) {
      if (!this.seenGroups.has(id)) box.visible = false
    }
    this.gl.render(this.scene, this.camera)
    this.overlayCtx.setTransform(1, 0, 0, 1, 0, 0)
  }

  drawSelectionOverlay(
    bounds: Rect,
    style?: NodePaintView['selectStyle'],
    alpha = 1,
    _rotation?: OverlayRotation,
  ): void {
    const ctx = this.overlayCtx
    const pad = style?.padding ?? 2
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = style?.color ?? '#3b82f6'
    ctx.lineWidth = (style?.width ?? 2) / Math.max(this.viewport.zoom, 1e-6)
    ctx.strokeRect(
      bounds.x - pad,
      bounds.y - pad,
      bounds.width + pad * 2,
      bounds.height + pad * 2,
    )
    ctx.restore()
  }

  drawHoverOverlay(
    bounds: Rect,
    style?: NodePaintView['hoverStyle'],
    alpha = 1,
    _rotation?: OverlayRotation,
  ): void {
    const ctx = this.overlayCtx
    const pad = style?.padding ?? 2
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = style?.color ?? 'rgba(59, 130, 246, 0.65)'
    ctx.lineWidth = (style?.width ?? 1.5) / Math.max(this.viewport.zoom, 1e-6)
    ctx.setLineDash([4, 4])
    ctx.strokeRect(
      bounds.x - pad,
      bounds.y - pad,
      bounds.width + pad * 2,
      bounds.height + pad * 2,
    )
    ctx.restore()
  }

  drawOverlayAttachments(ops: readonly AttachmentPaintOp[], alpha?: number): void {
    void ops
    void alpha
  }

  drawMarquee(rect: Rect): void {
    const ctx = this.overlayCtx
    ctx.save()
    ctx.strokeStyle = '#3b82f6'
    ctx.setLineDash([4, 4])
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
    ctx.restore()
  }

  drawEdgeRubberBand(from: Point, to: Point): void {
    const ctx = this.overlayCtx
    ctx.save()
    ctx.strokeStyle = '#94a3b8'
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
    ctx.restore()
  }

  drawLazyMoveGhost(bounds: Rect): void {
    this.drawSelectionOverlay(bounds, { color: '#94a3b8', width: 1 }, 0.5)
  }

  drawResizeHandle(center: Point, size: number): void {
    const ctx = this.overlayCtx
    const half = size / 2
    ctx.fillStyle = '#3b82f6'
    ctx.fillRect(center.x - half, center.y - half, size, size)
  }

  drawEdgeBendHandle(center: Point, size: number): void {
    this.drawResizeHandle(center, size)
  }

  drawDebugElementBounds?(elements: readonly DebugElementBounds[]): void {
    void elements
  }

  /**
   * Raycast pick against scene objects tagged with `userData.aitopoId`.
   * Coordinates are CSS pixels relative to the root canvas.
   */
  hitTestScreen3d(screenX: number, screenY: number): { id: string; kind: string } | null {
    const w = Math.max(1, this.viewport.width)
    const h = Math.max(1, this.viewport.height)
    this.pointerNdc.set((screenX / w) * 2 - 1, -(screenY / h) * 2 + 1)
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const targets: THREE.Object3D[] = [
      ...this.nodeMeshes.values(),
      ...this.edgeLines.values(),
      ...this.groupBoxes.values(),
    ].filter(o => o.visible)
    const hits = this.raycaster.intersectObjects(targets, false)
    for (const hit of hits) {
      const id = hit.object.userData.aitopoId
      const kind = hit.object.userData.aitopoKind
      if (typeof id === 'string' && typeof kind === 'string') {
        return { id, kind }
      }
    }
    return null
  }

  /** Release GPU resources; safe to call more than once. */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    const disposeMaterial = (material: THREE.Material | THREE.Material[]): void => {
      if (Array.isArray(material)) {
        for (const m of material) m.dispose()
        return
      }
      material.dispose()
    }
    for (const mesh of this.nodeMeshes.values()) {
      mesh.geometry.dispose()
      disposeMaterial(mesh.material)
    }
    for (const line of this.edgeLines.values()) {
      line.geometry.dispose()
      disposeMaterial(line.material)
    }
    for (const box of this.groupBoxes.values()) {
      box.geometry.dispose()
      disposeMaterial(box.material)
    }
    this.nodeMeshes.clear()
    this.edgeLines.clear()
    this.groupBoxes.clear()
    this.gl.dispose()
  }
}
