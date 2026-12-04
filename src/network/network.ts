/**
 * Network: mount, RAF validate loop, protocol API, event fan-out.
 */

import {
  containsRect,
  growRect,
  hitRect,
  intersectsRect,
  inverseRotatePointAround,
  rotatedAabbOfRectAbout,
  unionRect,
  distanceToPolyline,
  type Rect,
} from '../geom.ts'
import { BULK_SELECTION_UI_CAP } from '../interaction/bulk-ui.ts'
import {
  DEFAULT_LAYER_ID,
  isLayerEditable,
  isLayerMovable,
  isLayerVisible,
} from '../model/layer.ts'
import { GraphScene } from '../model/scene.ts'
import type { GraphEvent } from '../protocol/events.ts'
import type { GraphPatch } from '../protocol/patch.ts'
import { graphPatchSchema } from '../protocol/schema.ts'
import type {
  GraphCamera3,
  GraphDocument,
  GraphEdge,
  GraphGroup,
  GraphLayer,
  GraphNode,
  GraphPath,
  GraphShapeNode,
  GraphViewport,
} from '../protocol/types.ts'
import { Canvas2DRenderer } from '../render/canvas2d.ts'
import type { OverlayRotation, Renderer } from '../render/canvas2d.ts'
import type { DebugElementBounds } from '../render/debug-bounds.ts'
import { createRuntimeRendererBridge } from '../render/webgl/runtime/renderer-bridge.ts'
import type { WebGLRuntime } from '../render/webgl/runtime/types.ts'
import {
  groupBounds,
  nodeBounds,
  ViewSet,
} from '../ui/index.ts'
import { computeGroupBandBounds, listDescendantNodeIds } from '../ui/group-state.ts'
import {
  CreateEdgeInteraction,
  DeleteEdgeInteraction,
  MarqueeSelectInteraction,
  MoveEdgeBendInteraction,
  MoveNodeInteraction,
  MovePathVertexInteraction,
  MoveShapeNodeVertexInteraction,
  PanZoomInteraction,
  ResizeNodeInteraction,
  SelectActivateInteraction,
  type HitKind,
  type Interaction,
  type OverlayChrome,
} from '../interaction/index.ts'
import { layoutFlowColumns, layoutGrid } from '../layout/index.ts'
import {
  installGeometric2dDefaults,
  installGeometric3dDefaults,
  installGeometricWebglDefaults,
  PresentationRegistry,
  type RenderMode,
} from '../presentation/index.ts'
import { DirtyAccumulator, MAX_PARTIAL_DIRTY_ABSORBS } from './dirty.ts'
import { DIRTY_SEED_AA_GROW } from './paint-pad.ts'
import { GestureEditor } from './gesture-editor.ts'
import { OverlayChromeRegistry } from './overlay-chrome-registry.ts'
import { MAX_ZOOM, MIN_ZOOM, Viewport } from './viewport.ts'

export type GraphEventHandler = (event: GraphEvent) => void

export interface NetworkOptions {
  /** Extra interactions beyond defaults. */
  readonly interactions?: readonly Interaction[]
  /**
   * Attach the default interaction set when true (default true):
   * pan/zoom, click select/activate, node/group move, Shift-marquee select.
   * Ignored after a later `setEditing` call (that replaces the stack).
   */
  readonly defaultInteractions?: boolean
  /**
   * Edge `kind` used by the built-in edit pack's Alt+drag create (`setEditing(true)`).
   * Default `flow`.
   */
  readonly createEdgeKind?: string
  debugPaintRects?: boolean
  /**
   * When true, partial scene paints flood-absorb intersecting neighbors
   * (AA grow + neighbor union, absorb cap → `'all'`).
   * Default `true`. Dense hosts (OCC-scale) pass `false` for AA grow only.
   */
  readonly expandPartialDirty?: boolean
  /**
   * Host default for node icon visibility when `style.showIcon` is omitted.
   * Default `true`. Per-node `style.showIcon` always wins.
   */
  readonly showNodeIcons?: boolean
  /**
   * Top-right Zoom + rAF FPS HUD on the view. Default `true`.
   */
  readonly viewStatsVisible?: boolean
  /**
   * Zoom floor for wheel / setZoom / fitBounds / setCamera.
   * Default {@link MIN_ZOOM} (`1e-6`, effectively unrestricted).
   */
  readonly minZoom?: number
  /**
   * Zoom ceiling. Default {@link MAX_ZOOM} (`1e6`, effectively unrestricted).
   */
  readonly maxZoom?: number
  /**
   * Build the paint backend after canvases exist.
   * Default: Canvas2DRenderer with the mounted root/overlay canvases.
   */
  readonly createRenderer?: (canvases: {
    readonly root: HTMLCanvasElement
    readonly overlay: HTMLCanvasElement
    readonly debugPaintRects: boolean
  }) => Renderer
  /**
   * Build the WebGL (3D) paint backend. Required for {@link Network.setRenderMode}
   * `'3d'` when {@link createWebGLRuntime} is omitted (transitional Canvas2D↔WebGL swap).
   * Hosts typically pass `createWebGLRenderer` from `src/render/webgl`
   * (optional `three` peer) so Network never statically imports three.
   */
  readonly createWebGLRenderer?: (canvases: {
    readonly root: HTMLCanvasElement
    readonly overlay: HTMLCanvasElement
    readonly debugPaintRects: boolean
  }) => Renderer
  /**
   * Dual-mode target: mount a {@link WebGLRuntime} once. `setRenderMode` then only
   * switches ortho ↔ perspective (no Canvas2D paint-backend swap). Prefer this over
   * {@link createWebGLRenderer} for new dual-mode hosts.
   */
  readonly createWebGLRuntime?: (canvases: {
    readonly root: HTMLCanvasElement
    readonly overlay: HTMLCanvasElement
    readonly debugPaintRects: boolean
  }) => WebGLRuntime
}

/**
 * Resolve the paint backend for a mounted Network.
 * @param options - Network options (may supply createRenderer).
 * @param canvases - mounted root/overlay canvases and debug flag.
 */
export function resolveRenderer(
  options: NetworkOptions,
  canvases: {
    readonly root: HTMLCanvasElement
    readonly overlay: HTMLCanvasElement
    readonly debugPaintRects: boolean
  },
): Renderer {
  if (options.createRenderer !== undefined) {
    return options.createRenderer(canvases)
  }
  return new Canvas2DRenderer({
    root: canvases.root,
    overlay: canvases.overlay,
    ...(canvases.debugPaintRects ? { debugPaintRects: true } : {}),
  })
}

/** Fail loud when a 3D renderer cannot pick document ids. */
function assertWebGLHitAdapter(renderer: Renderer): void {
  const hit = (renderer as { hitTestScreen3d?: unknown }).hitTestScreen3d
  if (typeof hit !== 'function') {
    throw new Error(
      '3d HitAdapter missing; WebGL renderer must implement hitTestScreen3d',
    )
  }
}

/**
 * Host-facing Network: Document/Patch API + Canvas mount.
 */
export class Network {
  readonly scene = new GraphScene()
  readonly viewport = new Viewport()
  private readonly dirty = new DirtyAccumulator()
  private readonly views = new ViewSet()
  private readonly listeners = new Set<GraphEventHandler>()
  private readonly options: NetworkOptions
  private readonly chrome: OverlayChromeRegistry
  private readonly gestures: GestureEditor
  private view: HTMLDivElement | null = null
  private rootCanvas: HTMLCanvasElement | null = null
  private overlayCanvas: HTMLCanvasElement | null = null
  private renderer: Renderer | null = null
  private hudEl: HTMLDivElement | null = null
  private rafId = 0
  private flowPhase = 0
  private needsScenePaint = true
  private needsOverlayPaint = true
  /** Mirrors renderer debug flag; gates OBB/AABB collection each validate. */
  private debugPaintRects = false
  /** Neighbor flood for partial dirty; default on (`NetworkOptions.expandPartialDirty`). */
  private expandPartialDirtyEnabled = true
  private disposed = false
  private resizeObserver: ResizeObserver | null = null
  private readonly disposers: Array<() => void> = []
  private interactionModules: Interaction[] = []
  /** rAF ticks counted toward the HUD FPS window. */
  private fpsFrameCount = 0
  private fpsWindowStartMs = 0
  private fpsDisplay = 0
  /** Last `setEditing` value; null until the host calls `setEditing`. */
  private editingEnabled: boolean | null = null
  /**
   * Parent cameras pushed on each `enterSubNetwork`, popped on `exitSubNetwork`
   * so exit restores zoom / pan from before that enter (aligned with stack depth).
   */
  private readonly cameraStack: GraphViewport[] = []
  /**
   * Last camera while inside each SubNetwork path (stack ids joined), saved on
   * exit and restored on a later enter of the same path.
   */
  private readonly cameraByPath = new Map<string, GraphViewport>()
  /** Kind → Presenter table; geometric 2D defaults installed at construct. */
  private readonly presentationRegistry = new PresentationRegistry()
  /** Active paint dimension; `'3d'` requires Chunk 3 WebGL backend. */
  private renderMode: RenderMode = '2d'
  /**
   * Dual-mode Runtime (ortho ↔ perspective). When set, mode switch does not
   * swap Canvas2D ↔ WebGL paint backends.
   */
  private webglRuntime: WebGLRuntime | null = null
  /** Session 3D camera (optional doc.camera3 seeded on load). */
  private camera3: GraphCamera3 = {
    position: { x: 0, y: -800, z: 600 },
    target: { x: 0, y: 0, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    fov: 50,
  }

  constructor(options: NetworkOptions = {}) {
    this.options = options
    this.debugPaintRects = options.debugPaintRects === true
    this.expandPartialDirtyEnabled = options.expandPartialDirty !== false
    this.views.setShowNodeIconsDefault(options.showNodeIcons !== false)
    this.viewport.setZoomRange(
      options.minZoom ?? MIN_ZOOM,
      options.maxZoom ?? MAX_ZOOM,
    )
    installGeometric2dDefaults(this.presentationRegistry)
    installGeometric3dDefaults(this.presentationRegistry)
    if (options.createWebGLRuntime !== undefined) {
      installGeometricWebglDefaults(this.presentationRegistry)
    }
    this.chrome = new OverlayChromeRegistry(() => {
      this.requestOverlayPaint()
    })
    this.gestures = new GestureEditor({
      scene: this.scene,
      views: this.views,
      dirty: this.dirty,
      scheduleScenePaint: () => {
        this.scheduleScenePaint()
      },
      apply: patch => {
        this.apply(patch)
      },
      emit: event => {
        this.emit(event)
      },
    })
  }

  /** Presentation registry owned by this Network (geometric 2D defaults installed). */
  getPresentationRegistry(): PresentationRegistry {
    return this.presentationRegistry
  }

  /** Current render mode (`'2d'` until a 3D backend is available). */
  getRenderMode(): RenderMode {
    return this.renderMode
  }

  /** Session {@link GraphCamera3} for OrbitCameraInteraction / WebGL framing. */
  getCamera3(): GraphCamera3 {
    return this.camera3
  }

  /** Replace session camera3 and schedule a scene paint. */
  setCamera3(camera: GraphCamera3): void {
    this.camera3 = camera
    this.webglRuntime?.setCamera3(camera)
    this.scheduleScenePaint()
  }

  /**
   * Switch presentation mode without reloading the document.
   * With {@link NetworkOptions.createWebGLRuntime}: projection only (ortho ↔ perspective).
   * Otherwise transitional: swaps Canvas2D ↔ WebGL via {@link NetworkOptions.createWebGLRenderer}.
   */
  setRenderMode(mode: RenderMode): void {
    if (mode === this.renderMode) return
    const hasRuntimeFactory = this.options.createWebGLRuntime !== undefined
    const hasWebGLFactory = this.options.createWebGLRenderer !== undefined
    if (mode === '3d' && !hasRuntimeFactory && !hasWebGLFactory) {
      throw new Error(
        '3d backend is not available; pass NetworkOptions.createWebGLRuntime or createWebGLRenderer (e.g. from render/webgl)',
      )
    }
    const previous = this.renderMode
    this.renderMode = mode
    if (this.webglRuntime !== null) {
      this.webglRuntime.setProjection(mode === '2d' ? 'ortho' : 'perspective')
      this.dirty.markAll()
      this.scheduleScenePaint()
      return
    }
    if (this.rootCanvas === null || this.view === null) return
    try {
      this.rebuildRendererForMode()
    } catch (err) {
      this.renderMode = previous
      throw err
    }
    this.dirty.markAll()
    this.scheduleScenePaint()
  }

  /** Dual-mode Runtime when mounted with {@link NetworkOptions.createWebGLRuntime}. */
  getWebGLRuntime(): WebGLRuntime | null {
    return this.webglRuntime
  }

  /**
   * Dispose current renderer and build the backend for {@link renderMode}.
   * Replaces stage canvases: a canvas that already has a 2D context cannot
   * acquire WebGL (and vice versa) — browsers return null / throw.
   */
  private rebuildRendererForMode(): void {
    if (this.rootCanvas === null || this.overlayCanvas === null || this.view === null) {
      throw new Error('Network.setRenderMode: canvases missing (mount first or wait until mounted)')
    }
    const current = this.renderer as (Renderer & { dispose?: () => void }) | null
    if (current?.dispose !== undefined) {
      current.dispose()
    }
    this.renderer = null
    const { root, overlay } = this.replaceStageCanvases()
    const canvases = {
      root,
      overlay,
      debugPaintRects: this.debugPaintRects,
    }
    if (this.renderMode === '3d') {
      const create = this.options.createWebGLRenderer
      if (create === undefined) {
        throw new Error(
          '3d backend is not available; pass NetworkOptions.createWebGLRenderer',
        )
      }
      const next = create(canvases)
      assertWebGLHitAdapter(next)
      this.renderer = next
    } else {
      this.renderer = resolveRenderer(this.options, canvases)
    }
    this.syncSize()
  }

  /** Swap root/overlay for a fresh pair so context type can change with mode. */
  private replaceStageCanvases(): {
    readonly root: HTMLCanvasElement
    readonly overlay: HTMLCanvasElement
  } {
    const view = this.view
    const oldRoot = this.rootCanvas
    const oldOverlay = this.overlayCanvas
    if (view === null || oldRoot === null || oldOverlay === null) {
      throw new Error('Network.replaceStageCanvases: stage not mounted')
    }
    const root = document.createElement('canvas')
    const overlay = document.createElement('canvas')
    for (const canvas of [root, overlay]) {
      canvas.style.position = 'absolute'
      canvas.style.inset = '0'
      canvas.style.width = '100%'
      canvas.style.height = '100%'
    }
    overlay.style.pointerEvents = 'none'
    oldRoot.replaceWith(root)
    oldOverlay.replaceWith(overlay)
    this.rootCanvas = root
    this.overlayCanvas = overlay
    return { root, overlay }
  }

  /**
   * Host default for node icons when `style.showIcon` is omitted.
   * Dirties views and schedules a scene paint.
   * @param value - whether icons are shown by default.
   */
  setShowNodeIcons(value: boolean): void {
    this.views.setShowNodeIconsDefault(value)
    this.scheduleScenePaint()
  }

  /**
   * Subscribe to GraphEvents.
   * @param handler - listener.
   * @returns unsubscribe.
   */
  on(handler: GraphEventHandler): () => void {
    this.listeners.add(handler)
    return () => { this.listeners.delete(handler) }
  }

  /**
   * @param input - GraphDocument or unknown JSON.
   */
  load(input: unknown): void {
    this.cameraStack.length = 0
    this.cameraByPath.clear()
    this.scene.load(input)
    this.views.rebuild(this.scene)
    this.views.validateDirty(this.scene)
    const cam = this.scene.camera
    this.viewport.setCamera(cam)
    const docCamera3 = this.scene.toJSON().camera3
    if (docCamera3 !== undefined) {
      this.camera3 = docCamera3
    }
    if (this.webglRuntime !== null) {
      this.webglRuntime.setCamera3(this.camera3)
      this.webglRuntime.syncDocument(this.scene.toJSON())
    }
    // Consume scene load invalidateAll — Network.dirty already markAll for paint.
    // Leaving the scene flag set would force the first apply() into markAll and
    // skip per-element old/new rect capture (breaks partial dirty after load).
    this.scene.takeDirty()
    this.dirty.markAll()
    this.scheduleScenePaint()
    this.emit({ type: 'documentChanged', reason: 'load' })
  }

  /** @returns active network document. */
  toJSON(): GraphDocument {
    return this.scene.toJSON()
  }

  /**
   * Full root `GraphDocument` including nested `networks`, with the active
   * leaf flushed. Use for Copy / Download JSON from hosts.
   */
  toRootJSON(): GraphDocument {
    return this.scene.toRootJSON()
  }

  /**
   * Whether light edit interactions are attached (`setEditing`).
   * `null` before the first `setEditing` call (constructor defaults apply).
   */
  get editing(): boolean | null {
    return this.editingEnabled
  }

  /**
   * Replace the interaction stack with basic or full-edit packs.
   * Basic (`false`, host default): pan/zoom, select/activate, drag-move, Shift-marquee
   * (same as constructor `defaultInteractions`).
   * Edit (`true`): basic + edge bend / path·shape vertex handles, resize corners,
   * Delete edge, Alt+drag create.
   * Does not remount the canvas (camera/selection stay).
   * @param enabled - true for full edit pack, false for basic drag/pan.
   */
  setEditing(enabled: boolean): void {
    this.editingEnabled = enabled
    this.detachInteractions()
    const basic: Interaction[] = [
      new PanZoomInteraction(),
      new SelectActivateInteraction(),
      new MoveNodeInteraction(),
      new MarqueeSelectInteraction(),
    ]
    const modules: Interaction[] = enabled
      ? [
        new PanZoomInteraction(),
        new SelectActivateInteraction(),
        new MovePathVertexInteraction(),
        new MoveShapeNodeVertexInteraction(),
        new MoveEdgeBendInteraction(),
        new ResizeNodeInteraction(),
        new MoveNodeInteraction(),
        new MarqueeSelectInteraction(),
        new DeleteEdgeInteraction(),
        new CreateEdgeInteraction({
          kind: this.options.createEdgeKind ?? 'flow',
          requireAlt: true,
        }),
      ]
      : basic
    this.interactionModules = modules
    for (const interaction of this.interactionModules) {
      this.disposers.push(interaction.attach(this))
    }
    this.requestOverlayPaint()
  }

  /**
   * Apply a GraphPatch atomically.
   * @param patch - patch object with `ops`.
   */
  apply(patch: GraphPatch | unknown): void {
    const parsed = graphPatchSchema.safeParse(patch)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw new Error(`GraphPatch parse failed: ${issue?.message ?? 'invalid'}`)
    }
    const nav = parsed.data.ops.find(op => op.op === 'enterSubNetwork' || op.op === 'exitSubNetwork')
    if (nav !== undefined) {
      if (parsed.data.ops.length !== 1) {
        throw new Error('SubNetwork navigation must be the only op in a patch')
      }
      if (nav.op === 'enterSubNetwork') this.enterSubNetwork(nav.id)
      else this.exitSubNetwork()
      return
    }
    const selection = parsed.data.ops.find(op => op.op === 'setSelection')
    this.scene.apply(parsed.data)
    this.syncDirtyFromScene()
    if (this.dirty.dirty) {
      this.scheduleScenePaint()
    } else {
      this.requestOverlayPaint()
    }
    if (selection?.op === 'setSelection') {
      this.scene.setSelection(selection.selectedIds)
      this.emit({ type: 'selectionChanged', selectedIds: selection.selectedIds })
    }
    for (const op of parsed.data.ops) {
      if (op.op !== 'setAlarms') continue
      this.emit({
        type: 'alarmChanged',
        elementId: op.elementId,
        alarms: this.scene.alarmsOf(op.elementId),
      })
    }
    this.emit({ type: 'documentChanged', reason: 'apply' })
  }

  /**
   * Run a named layout and emit layoutCompleted.
   * @param name - `grid` | `flow`.
   */
  layout(name: string): void {
    const doc = this.scene.toJSON()
    const positions = name === 'flow'
      ? layoutFlowColumns(doc)
      : name === 'grid'
        ? layoutGrid(doc)
        : (() => { throw new Error(`Unknown layout: ${name}`) })()
    this.scene.writePositions(positions)
    this.views.sync(this.scene)
    for (const id of Object.keys(positions)) {
      this.views.markNodeGeometryDirty(this.scene, id)
    }
    this.views.validateDirty(this.scene)
    for (const id of Object.keys(positions)) {
      const view = this.views.getNode(id)
      if (view?.isActive === true) this.dirty.add(view.paintBounds)
    }
    this.scheduleScenePaint()
    this.emit({ type: 'layoutCompleted', name, positions })
  }

  /**
   * Enter a child of the current document (`networks[id]`); stack may go deeper than one level.
   * Pushes the current camera so a later {@link exitSubNetwork} can restore zoom / pan.
   * If this stack path was visited before, restores the camera saved on the last exit.
   * @param id - network id under the active document.
   */
  enterSubNetwork(id: string): void {
    const cam = this.viewport.state
    this.cameraStack.push({ x: cam.x, y: cam.y, zoom: cam.zoom })
    this.scene.enterSubNetwork(id)
    this.views.rebuild(this.scene)
    this.views.validateDirty(this.scene)
    const saved = this.cameraByPath.get(networkPathKey(this.scene.networkStack))
    const cameraRestored = saved !== undefined
    if (saved !== undefined) {
      this.viewport.setCamera(saved)
      this.scene.setCamera(saved)
      this.emit({
        type: 'viewportChanged',
        viewport: { x: saved.x, y: saved.y, zoom: saved.zoom },
      })
    } else {
      // First visit: do not keep the parent zoom/pan. Fit when the view has a
      // real size (skip the 1×1 pre-mount default so headless callers stay put).
      // Hosts may still re-fit with their own padding / fitScale after the event.
      const { width, height } = this.viewport.state
      if (width > 1 && height > 1) this.fitContent()
    }
    this.dirty.markAll()
    this.scheduleScenePaint()
    this.emit({
      type: 'subNetworkChanged',
      activeNetworkId: this.scene.currentNetworkId,
      stack: this.scene.networkStack,
      direction: 'enter',
      cameraRestored,
    })
  }

  /**
   * Pop one SubNetwork level: save the current (child) camera for a later re-enter,
   * then restore the parent camera from before that enter.
   */
  exitSubNetwork(): void {
    const leavingPath = networkPathKey(this.scene.networkStack)
    const childCam = this.viewport.state
    this.cameraByPath.set(leavingPath, {
      x: childCam.x,
      y: childCam.y,
      zoom: childCam.zoom,
    })
    this.scene.exitSubNetwork()
    this.views.rebuild(this.scene)
    this.views.validateDirty(this.scene)
    const restored = this.cameraStack.pop()
    if (restored !== undefined) {
      this.viewport.setCamera(restored)
      this.scene.setCamera(restored)
      this.emit({
        type: 'viewportChanged',
        viewport: { x: restored.x, y: restored.y, zoom: restored.zoom },
      })
    }
    this.dirty.markAll()
    this.scheduleScenePaint()
    this.emit({
      type: 'subNetworkChanged',
      activeNetworkId: this.scene.currentNetworkId,
      stack: this.scene.networkStack,
      direction: 'exit',
      cameraRestored: false,
    })
  }

  /**
   * Mount into a parent element and start the RAF loop.
   * @param parent - host DOM node.
   */
  mount(parent: HTMLElement): void {
    if (this.view !== null) throw new Error('Network already mounted')
    this.disposed = false
    const view = document.createElement('div')
    view.className = 'aitopo-view'
    view.style.position = 'relative'
    view.style.width = '100%'
    view.style.height = '100%'
    view.style.overflow = 'hidden'
    view.style.touchAction = 'none'
    const root = document.createElement('canvas')
    const overlay = document.createElement('canvas')
    for (const canvas of [root, overlay]) {
      canvas.style.position = 'absolute'
      canvas.style.inset = '0'
      canvas.style.width = '100%'
      canvas.style.height = '100%'
    }
    overlay.style.pointerEvents = 'none'
    view.append(root, overlay)
    if (this.options.viewStatsVisible !== false) {
      const hud = document.createElement('div')
      hud.className = 'aitopo-view-stats'
      hud.setAttribute('aria-hidden', 'true')
      Object.assign(hud.style, {
        position: 'absolute',
        top: '8px',
        right: '8px',
        zIndex: '2',
        pointerEvents: 'none',
        padding: '4px 8px',
        borderRadius: '4px',
        background: 'rgba(15, 23, 42, 0.72)',
        color: '#e2e8f0',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '11px',
        lineHeight: '1.35',
        whiteSpace: 'pre',
        userSelect: 'none',
      })
      view.appendChild(hud)
      this.hudEl = hud
      this.syncViewStatsHud()
    }
    parent.appendChild(view)
    this.view = view
    this.rootCanvas = root
    this.overlayCanvas = overlay
    const mountCanvases = {
      root,
      overlay,
      debugPaintRects: this.options.debugPaintRects === true,
    }
    if (this.options.createWebGLRuntime !== undefined) {
      this.webglRuntime = this.options.createWebGLRuntime(mountCanvases)
      this.webglRuntime.setProjection(
        this.renderMode === '2d' ? 'ortho' : 'perspective',
      )
      this.webglRuntime.setCamera3(this.camera3)
      if (this.options.createWebGLRenderer !== undefined) {
        const next = this.options.createWebGLRenderer(mountCanvases)
        assertWebGLHitAdapter(next)
        this.renderer = next
      } else {
        this.renderer = createRuntimeRendererBridge(this.webglRuntime)
      }
    } else if (this.renderMode === '3d') {
      const create = this.options.createWebGLRenderer
      if (create === undefined) {
        throw new Error(
          '3d backend is not available; pass NetworkOptions.createWebGLRenderer',
        )
      }
      const next = create(mountCanvases)
      assertWebGLHitAdapter(next)
      this.renderer = next
    } else {
      this.renderer = resolveRenderer(this.options, mountCanvases)
    }
    this.syncSize()
    this.resizeObserver = new ResizeObserver(() => {
      this.syncSize()
      this.dirty.markAll()
      this.scheduleScenePaint()
    })
    this.resizeObserver.observe(view)
    this.attachInteractions()
    const loop = (time: number): void => {
      if (this.disposed) return
      this.rafId = requestAnimationFrame(loop)
      // HUD FPS tracks the continuous rAF cadence (display refresh), not paint-only.
      this.noteRafFrame(time)
      if (this.views.hasFlowingEdges(this.scene)) {
        this.flowPhase = time
        this.needsScenePaint = true
      }
      if (this.needsScenePaint || this.needsOverlayPaint) this.validate()
    }
    this.rafId = requestAnimationFrame(loop)
  }

  /** Tear down DOM, RAF, and interactions. */
  destroy(): void {
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    this.rafId = 0
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    for (const dispose of this.disposers.splice(0)) dispose()
    this.hudEl = null
    this.view?.remove()
    this.view = null
    this.rootCanvas = null
    this.overlayCanvas = null
    const current = this.renderer as (Renderer & { dispose?: () => void }) | null
    current?.dispose?.()
    this.renderer = null
    // When paint uses createWebGLRenderer alongside Runtime, dispose Runtime too.
    if (this.webglRuntime !== null && current?.dispose === undefined) {
      this.webglRuntime.dispose()
    } else if (
      this.webglRuntime !== null &&
      this.options.createWebGLRenderer !== undefined
    ) {
      this.webglRuntime.dispose()
    }
    this.webglRuntime = null
  }

  /** Root view element (for interactions). */
  getViewElement(): HTMLDivElement | null {
    return this.view
  }

  /** Overlay is non-interactive; events bind to root canvas. */
  getHitElement(): HTMLCanvasElement | null {
    return this.rootCanvas
  }

  setDebugPaintRects(value: boolean): void {
    this.debugPaintRects = value
    this.renderer?.setDebugPaintRects?.(value)
    this.dirty.markAll()
    this.scheduleScenePaint()
  }

  /**
   * Enable/disable neighbor flood expand for partial dirty paints.
   * @param value - true to run {@link expandPartialDirty}; false keeps AA grow only.
   */
  setExpandPartialDirty(value: boolean): void {
    this.expandPartialDirtyEnabled = value
  }

  /**
   * Select nodes and emit selectionChanged.
   * Selection glow paints under body fill on the root canvas, so selection
   * changes schedule a scene paint (not overlay-only).
   * @param ids - selected ids.
   */
  setSelection(ids: readonly string[]): void {
    const previous = [...this.scene.selectedIds]
    this.scene.setSelection(ids)
    const touched = new Set([...previous, ...ids])
    for (const id of touched) {
      const nodeView = this.views.getNode(id)
      if (nodeView?.isActive === true) this.dirty.add(nodeView.paintBounds)
      const groupView = this.views.getGroup(id)
      if (groupView?.isActive === true) this.dirty.add(groupView.paintBounds)
      const pathView = this.views.getPath(id)
      if (pathView !== undefined && pathView.points.length >= 2) {
        this.dirty.add(pathView.paintBounds)
      }
      const shapeNodeView = this.views.getShapeNode(id)
      if (shapeNodeView !== undefined && shapeNodeView.points.length >= 2) {
        this.dirty.add(shapeNodeView.paintBounds)
      }
      const edgeView = this.views.getEdge(id)
      if (edgeView?.isActive === true) this.dirty.add(edgeView.paintBounds)
    }
    this.scheduleScenePaint()
    this.emit({ type: 'selectionChanged', selectedIds: ids })
  }

  /**
   * @param id - hovered element id, or undefined to clear.
   */
  setHover(id: string | undefined): void {
    const previous = this.scene.hover
    if (previous === id) return
    this.scene.setHover(id)
    // Path / ShapeNode / Edge select·hover stroke lives on root (layer order).
    // Node hover itself stays overlay-only unless related edges also need a root refresh.
    let needsScene = false
    const dirtyEdge = (edgeId: string): void => {
      const edgeView = this.views.getEdge(edgeId)
      if (edgeView?.isActive !== true) return
      this.dirty.add(edgeView.paintBounds)
      needsScene = true
    }
    for (const hid of [previous, id]) {
      if (hid === undefined) continue
      const pathView = this.views.getPath(hid)
      if (pathView !== undefined && pathView.points.length >= 2) {
        this.dirty.add(pathView.paintBounds)
        needsScene = true
      }
      const shapeNodeView = this.views.getShapeNode(hid)
      if (shapeNodeView !== undefined && shapeNodeView.points.length >= 2) {
        this.dirty.add(shapeNodeView.paintBounds)
        needsScene = true
      }
      if (this.scene.edges.has(hid)) dirtyEdge(hid)
      if (this.scene.nodes.has(hid) || this.scene.groups.has(hid)) {
        for (const edge of this.scene.edges.values()) {
          if (edge.from === hid || edge.to === hid) dirtyEdge(edge.id)
        }
      }
    }
    if (needsScene) this.scheduleScenePaint()
    else this.requestOverlayPaint()
    this.emit({ type: 'hoverChanged', ...(id === undefined ? {} : { hoverId: id }) })
  }

  /**
   * Activate a node (click / dblclick).
   * @param nodeId - target.
   * @param detail - click kind.
   */
  activateNode(nodeId: string, detail: 'click' | 'dblclick'): void {
    this.emit({ type: 'nodeActivated', nodeId, detail })
  }

  /** Active sub-network id, or null at the root network. */
  get currentNetworkId(): string | null {
    return this.scene.currentNetworkId
  }

  /**
   * Update camera and emit viewportChanged.
   * @param mutate - mutates Viewport then syncs.
   */
  updateCamera(mutate: (viewport: Viewport) => void): void {
    mutate(this.viewport)
    const cam = this.viewport.state
    this.scene.setCamera({ x: cam.x, y: cam.y, zoom: cam.zoom })
    this.dirty.markAll()
    this.scheduleScenePaint()
    this.syncViewStatsHud()
    this.emit({
      type: 'viewportChanged',
      viewport: { x: cam.x, y: cam.y, zoom: cam.zoom } satisfies GraphViewport,
    })
  }

  /**
   * Union bounds of everything painted in the active network (bodies, bands,
   * paths, shape nodes, and scene attachments like labels), or undefined when empty.
   */
  contentBounds(): Rect | undefined {
    this.views.validateDirty(this.scene)
    let bounds: Rect | undefined
    for (const view of this.views.pathViews()) {
      if (view.points.length < 2) continue
      bounds = unionRect(bounds, view.paintBounds)
    }
    for (const view of this.views.shapeNodeViews()) {
      if (view.points.length < 2) continue
      bounds = unionRect(bounds, view.paintBounds)
    }
    for (const view of this.views.nodeViews()) {
      if (!view.isActive) continue
      bounds = unionRect(bounds, view.paintBounds)
    }
    for (const view of this.views.edgeViews()) {
      if (!view.isActive) continue
      bounds = unionRect(bounds, view.paintBounds)
    }
    for (const view of this.views.groupViews()) {
      if (!view.isActive) continue
      bounds = unionRect(
        bounds,
        rotatedAabbOfRectAbout(view.bandBounds, view.pivot, view.angle),
      )
    }
    return bounds
  }

  /**
   * Zoom and pan so the active network's content fits the viewport.
   * @param padding - CSS pixels kept clear on every side.
   */
  fitContent(padding = 24): void {
    const bounds = this.contentBounds()
    if (bounds === undefined) return
    this.updateCamera(viewport => {
      viewport.fitBounds(bounds, padding)
    })
  }

  /**
   * Hit-test at a screen point relative to the hit canvas.
   * Order matches reverse paint (twaver `getElementAt` top-down):
   * nodes → stroke shapeNodes → edges → groups → stroke paths →
   * filled paths → filled shapeNodes
   * (filled surfaces paint lowest so linework / boxes stay selectable above).
   * Edges paint above group bands, so polyline hits must win over band fill.
   * Edge labels / alarms (union attachments) are hittable like twaver link attachments.
   */
  hitTestScreen(screenX: number, screenY: number): { id: string; kind: HitKind } | undefined {
    if (this.renderMode === '3d') {
      const renderer = this.renderer as
        | (Renderer & {
          hitTestScreen3d?: (
            sx: number,
            sy: number,
          ) => { id: string; kind: string } | null
        })
        | null
      if (renderer?.hitTestScreen3d === undefined) {
        throw new Error('3d HitAdapter missing; WebGL renderer must implement hitTestScreen3d')
      }
      const hit = renderer.hitTestScreen3d(screenX, screenY)
      if (hit === null) return undefined
      return { id: hit.id, kind: hit.kind as HitKind }
    }
    const world = this.viewport.screenToWorld({ x: screenX, y: screenY })
    const zoom = this.viewport.state.zoom
    this.views.validateDirty(this.scene)
    const pad = 4 / zoom
    const layers = this.scene.paintLayers
    for (let li = layers.length - 1; li >= 0; li -= 1) {
      const layer = layers[li]!
      if (!isLayerVisible(layer)) continue
      const hit = this.hitTestOnLayer(layer.id, world, zoom, pad)
      if (hit !== undefined) return hit
    }
    return undefined
  }

  /**
   * @param id - node id.
   * @returns node from the active network, or undefined.
   */
  getNode(id: string): GraphNode | undefined {
    return this.scene.nodes.get(id)
  }

  /** @param id - group id. @returns group from the active network, or undefined. */
  getGroup(id: string): GraphGroup | undefined {
    return this.scene.groups.get(id)
  }

  /** @returns nodes in the active network. */
  getNodes(): readonly GraphNode[] {
    return [...this.scene.nodes.values()]
  }

  /** @returns groups in the active network. */
  getGroups(): readonly GraphGroup[] {
    return [...this.scene.groups.values()]
  }

  /** @returns edges in the active network. */
  getEdges(): readonly GraphEdge[] {
    return [...this.scene.edges.values()]
  }

  /** @returns freestanding paths in the active network. */
  getPaths(): readonly GraphPath[] {
    return [...this.scene.paths.values()]
  }

  /** @returns shape nodes in the active network. */
  getShapeNodes(): readonly GraphShapeNode[] {
    return [...this.scene.shapeNodes.values()]
  }

  /**
   * Resolved layer policy for an element (omitted `layerId` → default).
   * @param elementId - element id.
   */
  getElementLayer(elementId: string): GraphLayer {
    return this.scene.layerOf(elementId)
  }

  /**
   * Whether the element's layer allows drag-move.
   * @param elementId - element id.
   */
  isLayerMovable(elementId: string): boolean {
    return isLayerMovable(this.scene.layerOf(elementId))
  }

  /**
   * Whether the element's layer allows edit chrome.
   * @param elementId - element id.
   */
  isLayerEditable(elementId: string): boolean {
    return isLayerEditable(this.scene.layerOf(elementId))
  }

  /**
   * Register transient overlay paint; disposer removes it and requests a repaint.
   * @param chrome - painter invoked each validate after scene paint.
   * @returns disposer.
   */
  addOverlayChrome(chrome: OverlayChrome): () => void {
    return this.chrome.add(chrome)
  }

  /**
   * Schedule overlay clear + selection/hover/chrome paint.
   * Does not clear or redraw the root canvas.
   */
  requestOverlayPaint(): void {
    this.needsOverlayPaint = true
  }

  /**
   * Alias of {@link Network.requestOverlayPaint}.
   * Prefer `requestOverlayPaint` in new code.
   */
  requestPaint(): void {
    this.requestOverlayPaint()
  }

  /**
   * Restrict paint to mover node ids (+ incident edges). Pass `undefined` for full scene.
   * @param nodeIds - ids to keep visible during drag, or undefined to clear.
   */
  setDragPaintFilter(nodeIds: readonly string[] | undefined): void {
    this.gestures.setDragPaintFilter(nodeIds)
  }

  /** @returns selected element ids. */
  getSelectedIds(): readonly string[] {
    return [...this.scene.selectedIds]
  }

  /**
   * Hit-test groups at a screen point (smallest area wins; equal area prefers topmost).
   * @param screenX - CSS x relative to the hit canvas.
   * @param screenY - CSS y relative to the hit canvas.
   * @returns group id, or undefined.
   */
  hitTestGroupScreen(screenX: number, screenY: number): string | undefined {
    const world = this.screenToWorld(screenX, screenY)
    this.views.validateDirty(this.scene)
    let bestId: string | undefined
    let bestArea = Infinity
    const groups = [...this.scene.groups.values()]
    for (let i = groups.length - 1; i >= 0; i -= 1) {
      const group = groups[i]!
      const view = this.views.getGroup(group.id)
      if (view === undefined || !view.isVisible) continue
      const local = view.angle === 0
        ? world
        : inverseRotatePointAround(world, view.pivot, view.angle)
      if (!hitRect(local, view.bandBounds)) continue
      const area = view.bandBounds.width * view.bandBounds.height
      if (bestId === undefined || area < bestArea) {
        bestId = group.id
        bestArea = area
      }
    }
    return bestId
  }

  /**
   * Validated band / collapsed-body bounds of a group (auto-fit aware).
   * @param id - group id.
   * @returns world rect, or undefined when the group is inactive.
   */
  getGroupBandBounds(id: string): { x: number; y: number; width: number; height: number } | undefined {
    this.views.validateDirty(this.scene)
    const view = this.views.getGroup(id)
    if (view === undefined || !view.isActive) return undefined
    return view.bandBounds
  }

  /**
   * Validated edge path AABB for marquee selection.
   * @param id - edge id.
   * @returns world rect, or undefined when the edge is inactive.
   */
  getEdgePathBounds(id: string): { x: number; y: number; width: number; height: number } | undefined {
    this.views.validateDirty(this.scene)
    const view = this.views.getEdge(id)
    if (view === undefined || !view.isActive) return undefined
    return view.pathBounds
  }

  /**
   * Validated freestanding path AABB for marquee / dirty-rect.
   * @param id - path id.
   * @returns world rect, or undefined when missing / empty.
   */
  getPathBounds(id: string): { x: number; y: number; width: number; height: number } | undefined {
    this.views.validateDirty(this.scene)
    const view = this.views.getPath(id)
    if (view === undefined || view.points.length < 2) return undefined
    return view.bounds
  }

  /**
   * Validated shape-node AABB for marquee / dirty-rect.
   * @param id - shape-node id.
   * @returns world rect, or undefined when missing / empty.
   */
  getShapeNodeBounds(id: string): { x: number; y: number; width: number; height: number } | undefined {
    this.views.validateDirty(this.scene)
    const view = this.views.getShapeNode(id)
    if (view === undefined || view.points.length < 2) return undefined
    return view.bounds
  }

  /**
   * @param screenX - CSS x relative to the hit canvas.
   * @param screenY - CSS y relative to the hit canvas.
   * @returns world point.
   */
  screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    return this.viewport.screenToWorld({ x: screenX, y: screenY })
  }

  /**
   * Live preview position during drag (no nodeMoved / documentChanged).
   * Unions old and new node/edge bounds into the dirty accumulator (not full-frame)
   * unless a drag paint filter is active.
   * @param id - node id.
   * @param x - world x.
   * @param y - world y.
   */
  previewNodePosition(id: string, x: number, y: number): void {
    this.gestures.previewNodePosition(id, x, y)
  }

  /**
   * Batch live preview for multi-select node drag.
   * @param updates - id → world x/y.
   */
  previewNodePositions(
    updates: readonly { readonly id: string; readonly x: number; readonly y: number }[],
  ): void {
    this.gestures.previewNodePositions(updates)
  }

  /**
   * Live preview of a group drag (group origin + member nodes).
   * @param args - deltas and drag-start origins.
   */
  previewGroupMove(args: {
    groupId: string
    dx: number
    dy: number
    groupFrom: { x: number; y: number }
    members: readonly { id: string; fromX: number; fromY: number }[]
    childGroups?: readonly { id: string; fromX: number; fromY: number }[]
  }): void {
    this.gestures.previewGroupMove(args)
  }

  /**
   * Live preview bounds during resize (no nodeResized / documentChanged until commit).
   * @param id - node id.
   * @param bounds - world x/y/w/h.
   */
  previewNodeBounds(
    id: string,
    bounds: { x: number; y: number; w: number; h: number },
  ): void {
    this.gestures.previewNodeBounds(id, bounds)
  }

  /**
   * Commit a node move with optional group membership change.
   * Emits `nodeMoved`; emits `groupMembershipChanged` when membership changes.
   *
   * `toGroupId` sentinel (presence vs value):
   * - property omitted → membership unchanged
   * - `toGroupId: undefined` (key present) → clear membership
   * - `toGroupId: 'g…'` → reparent into that group
   *
   * @param args - from/to positions and optional target group id.
   */
  commitNodeMove(args: {
    nodeId: string
    from: { x: number; y: number }
    to: { x: number; y: number }
    toGroupId?: string | undefined
  }): void {
    this.gestures.commitNodeMove(args)
  }

  /**
   * Batch commit many node moves in one patch (dense multi-select).
   * @param moves - per-node from/to.
   */
  commitNodeMoves(
    moves: readonly {
      readonly nodeId: string
      readonly from: { x: number; y: number }
      readonly to: { x: number; y: number }
    }[],
  ): void {
    this.gestures.commitNodeMoves(moves)
  }

  /**
   * Commit a group drag: updateGroup x/y and member node positions.
   * @param args - group and member from/to.
   */
  commitGroupMove(args: {
    groupId: string
    groupFrom: { x: number; y: number }
    groupTo: { x: number; y: number }
    members: readonly {
      id: string
      from: { x: number; y: number }
      to: { x: number; y: number }
    }[]
    childGroups?: readonly {
      id: string
      from: { x: number; y: number }
      to: { x: number; y: number }
    }[]
  }): void {
    this.gestures.commitGroupMove(args)
  }

  /**
   * Toggle group expand/collapse (double-click path).
   * @param groupId - group id.
   */
  toggleGroupExpanded(groupId: string): void {
    this.gestures.toggleGroupExpanded(groupId)
  }

  /**
   * Commit a node resize.
   * @param args - from/to bounds.
   */
  commitNodeResize(args: {
    nodeId: string
    from: { x: number; y: number; w: number; h: number }
    to: { x: number; y: number; w: number; h: number }
  }): void {
    this.gestures.commitNodeResize(args)
  }

  /**
   * Commit a new directed edge. Skips when endpoints missing, identical, or a same-direction edge exists.
   * @param args - endpoints and optional kind / id.
   * @returns created edge id, or undefined when skipped.
   */
  commitEdgeCreate(args: {
    from: string
    to: string
    kind?: string
    id?: string
  }): string | undefined {
    return this.gestures.commitEdgeCreate(args)
  }

  /**
   * Remove edges by id; emits `edgeRemoved` for each existing id.
   * @param edgeIds - edge ids to remove.
   */
  commitEdgeRemove(edgeIds: readonly string[]): void {
    this.gestures.commitEdgeRemove(edgeIds)
  }

  /**
   * Live preview of edge bend waypoints.
   * @param edgeId - edge id.
   * @param waypoints - intermediate points.
   */
  previewEdgeWaypoints(
    edgeId: string,
    waypoints: readonly { readonly x: number; readonly y: number }[],
  ): void {
    this.gestures.previewEdgeWaypoints(edgeId, waypoints)
  }

  /**
   * Live preview of path control points (no pathUpdated).
   * @param pathId - path id.
   * @param points - control points.
   */
  previewPathPoints(
    pathId: string,
    points: readonly { readonly x: number; readonly y: number }[],
  ): void {
    this.gestures.previewPathPoints(pathId, points)
  }

  /**
   * Live preview of shape-node control points (no shapeNodeUpdated).
   * @param shapeNodeId - shape-node id.
   * @param points - control points.
   */
  previewShapeNodePoints(
    shapeNodeId: string,
    points: readonly { readonly x: number; readonly y: number }[],
  ): void {
    this.gestures.previewShapeNodePoints(shapeNodeId, points)
  }

  /**
   * Commit edge bend waypoints; emits `edgeWaypointsChanged`.
   * @param args - edge id and from/to waypoint lists.
   */
  commitEdgeWaypoints(args: {
    edgeId: string
    from: readonly { readonly x: number; readonly y: number }[]
    to: readonly { readonly x: number; readonly y: number }[]
  }): void {
    this.gestures.commitEdgeWaypoints(args)
  }

  /**
   * Commit a new freestanding path. Skips when fewer than two points or id collision.
   * @param args - control points and optional style / id / closed.
   * @returns created path id, or undefined when skipped.
   */
  commitPathCreate(args: {
    points: readonly { readonly x: number; readonly y: number }[]
    closed?: boolean
    style?: GraphPath['style']
    label?: string
    id?: string
  }): string | undefined {
    return this.gestures.commitPathCreate(args)
  }

  /**
   * Commit a path update; emits `pathUpdated`.
   * @param args - path id and patch fragment.
   */
  commitPathUpdate(args: {
    pathId: string
    patch: {
      points?: readonly { readonly x: number; readonly y: number }[]
      closed?: boolean
      label?: string
      locked?: boolean
      style?: GraphPath['style']
    }
  }): void {
    this.gestures.commitPathUpdate(args)
  }

  /**
   * Remove paths by id; emits `pathRemoved` for each existing id.
   * @param pathIds - path ids to remove.
   */
  commitPathRemove(pathIds: readonly string[]): void {
    this.gestures.commitPathRemove(pathIds)
  }

  /**
   * Commit a new shape node. Skips when fewer than two points or id collision.
   * @param args - control points and optional style / id / closed.
   * @returns created shape-node id, or undefined when skipped.
   */
  commitShapeNodeCreate(args: {
    points: readonly { readonly x: number; readonly y: number }[]
    closed?: boolean
    style?: GraphShapeNode['style']
    label?: string
    id?: string
  }): string | undefined {
    return this.gestures.commitShapeNodeCreate(args)
  }

  /**
   * Commit a shape-node update; emits `shapeNodeUpdated`.
   * @param args - shape-node id and patch fragment.
   */
  commitShapeNodeUpdate(args: {
    shapeNodeId: string
    patch: {
      points?: readonly { readonly x: number; readonly y: number }[]
      closed?: boolean
      label?: string
      locked?: boolean
      style?: GraphShapeNode['style']
    }
  }): void {
    this.gestures.commitShapeNodeUpdate(args)
  }

  /**
   * Remove shape nodes by id; emits `shapeNodeRemoved` for each existing id.
   * @param shapeNodeIds - shape-node ids to remove.
   */
  commitShapeNodeRemove(shapeNodeIds: readonly string[]): void {
    this.gestures.commitShapeNodeRemove(shapeNodeIds)
  }

  previewElementAngle(args: {
    kind: 'node' | 'group' | 'path' | 'shapeNode'
    id: string
    angle: number
  }): void {
    this.gestures.previewElementAngle(args)
  }

  commitElementAngle(args: {
    kind: 'node' | 'group' | 'path' | 'shapeNode'
    id: string
    from: number
    to: number
  }): void {
    this.gestures.commitElementAngle(args)
  }

  /** Mark that a drag consumed this pointer gesture. */
  markGestureDragged(): void {
    this.gestures.markGestureDragged()
  }

  /** @returns true when markGestureDragged ran since the last clear. */
  wasGestureDragged(): boolean {
    return this.gestures.wasGestureDragged()
  }

  /** Reset the drag-consumed flag. */
  clearGestureDragged(): void {
    this.gestures.clearGestureDragged()
  }

  /**
   * Fan out a GraphEvent to subscribers.
   * @param event - event payload.
   */
  emit(event: GraphEvent): void {
    for (const listener of this.listeners) listener(event)
  }

  private detachInteractions(): void {
    for (const dispose of this.disposers.splice(0)) dispose()
    this.interactionModules = []
  }

  private attachInteractions(): void {
    if (this.editingEnabled !== null) {
      this.setEditing(this.editingEnabled)
      return
    }
    const defaults = this.options.defaultInteractions === false
      ? []
      : [
        new PanZoomInteraction(),
        new SelectActivateInteraction(),
        new MoveNodeInteraction(),
        new MarqueeSelectInteraction(),
      ]
    this.interactionModules = [...defaults, ...(this.options.interactions ?? [])]
    for (const interaction of this.interactionModules) {
      this.disposers.push(interaction.attach(this))
    }
  }

  private syncSize(): void {
    if (this.view === null) return
    const rect = this.view.getBoundingClientRect()
    this.viewport.setViewSize({
      width: Math.max(1, Math.round(rect.width)),
      height: Math.max(1, Math.round(rect.height)),
    })
  }

  private syncDirtyFromScene(): void {
    const peek = this.scene.takeDirty()
    // Dense multi-op patches (OCC select-all commit): skip O(ids) rect capture.
    if (peek.invalidateAll || peek.ids.size > BULK_SELECTION_UI_CAP) {
      this.views.sync(this.scene)
      for (const view of this.views.nodeViews()) view.markDirty()
      for (const view of this.views.edgeViews()) view.markDirty()
      for (const view of this.views.groupViews()) view.markDirty()
      for (const view of this.views.pathViews()) view.markDirty()
      for (const view of this.views.shapeNodeViews()) view.markDirty()
      this.dirty.markAll()
      return
    }
    // Capture old geometry before membership sync drops removed Views.
    // Group expand/collapse remaps agent edges; capture those paths even when
    // collectPatchDirty only listed the group id (no memberMoves).
    const oldRects: Rect[] = []
    for (const id of peek.ids) {
      const nodeView = this.views.getNode(id)
      if (nodeView?.isActive === true) {
        oldRects.push(nodeView.paintBounds)
        this.pushIncidentEdgeAndEndpointRects(oldRects, id)
      }
      const edgeView = this.views.getEdge(id)
      if (edgeView?.isActive === true) {
        oldRects.push(edgeView.paintBounds)
        this.pushEdgeEndpointRects(oldRects, id)
      }
      const pathView = this.views.getPath(id)
      if (pathView !== undefined && pathView.points.length >= 2) {
        oldRects.push(pathView.paintBounds)
      }
      const shapeNodeView = this.views.getShapeNode(id)
      if (shapeNodeView !== undefined && shapeNodeView.points.length >= 2) {
        oldRects.push(shapeNodeView.paintBounds)
      }
      if (this.scene.groups.has(id)) {
        for (const rect of this.captureGroupTopologyRects(id)) oldRects.push(rect)
      } else {
        const groupView = this.views.getGroup(id)
        if (groupView?.isActive === true) oldRects.push(groupView.paintBounds)
      }
    }
    this.views.sync(this.scene)
    for (const id of peek.ids) {
      if (this.scene.nodes.has(id)) {
        this.views.markNodeGeometryDirty(this.scene, id)
      } else if (this.scene.groups.has(id)) {
        this.views.markGroupGeometryDirty(this.scene, id)
      } else {
        this.views.markDirty(id)
      }
    }
    this.views.validateDirty(this.scene)
    for (const rect of oldRects) this.dirty.add(rect)
    for (const id of peek.ids) {
      const nodeView = this.views.getNode(id)
      if (nodeView?.isActive === true) {
        this.dirty.add(nodeView.paintBounds)
        this.pushIncidentEdgeAndEndpointRects(undefined, id)
        continue
      }
      const edgeView = this.views.getEdge(id)
      if (edgeView?.isActive === true) {
        this.dirty.add(edgeView.paintBounds)
        this.pushEdgeEndpointRects(undefined, id)
        continue
      }
      const pathView = this.views.getPath(id)
      if (pathView !== undefined && pathView.points.length >= 2) {
        this.dirty.add(pathView.paintBounds)
        continue
      }
      const shapeNodeView = this.views.getShapeNode(id)
      if (shapeNodeView !== undefined && shapeNodeView.points.length >= 2) {
        this.dirty.add(shapeNodeView.paintBounds)
        continue
      }
      if (this.scene.groups.has(id)) {
        for (const rect of this.captureGroupTopologyRects(id)) this.dirty.add(rect)
        continue
      }
      const groupView = this.views.getGroup(id)
      if (groupView?.isActive === true) this.dirty.add(groupView.paintBounds)
    }
  }

  /**
   * Expand a partial dirty seed so any element whose paint AABB intersects it
   * contributes its **full** paint bounds. Stops mid-element clip clears that
   * leave AA / rotated-ink residuals on neighbors (e.g. pulsing vectorImage
   * AABB grazing a sibling ego).
   *
   * Each element is absorbed at most once. Non-finite AABBs are skipped —
   * NaN pads make `intersectsRect` true and `containsRect` false forever,
   * which previously hung the paint loop and froze the page.
   * Absorbs beyond {@link MAX_PARTIAL_DIRTY_ABSORBS} return `'all'`.
   */
  private expandPartialDirty(seed: Rect): Rect | 'all' {
    if (!isFiniteRect(seed)) return seed
    // twaver grows the unioned dirty rect by 2px after viewRect collection.
    let region = growRect(seed, DIRTY_SEED_AA_GROW)
    const absorbed = new Set<string>()
    let grew = true
    while (grew) {
      grew = false
      for (const node of this.scene.nodes.values()) {
        if (absorbed.has(`n:${node.id}`)) continue
        const view = this.views.getNode(node.id)
        if (view === undefined || !view.isVisible) continue
        const padded = view.paintBounds
        if (!isFiniteRect(padded)) continue
        if (!intersectsRect(padded, region) || containsRect(region, padded)) continue
        region = unionRect(region, padded)!
        absorbed.add(`n:${node.id}`)
        if (absorbed.size > MAX_PARTIAL_DIRTY_ABSORBS) return 'all'
        grew = true
      }
      for (const group of this.scene.groups.values()) {
        if (absorbed.has(`g:${group.id}`)) continue
        const view = this.views.getGroup(group.id)
        if (view === undefined || !view.isVisible) continue
        const padded = view.paintBounds
        if (!isFiniteRect(padded)) continue
        if (!intersectsRect(padded, region) || containsRect(region, padded)) continue
        region = unionRect(region, padded)!
        absorbed.add(`g:${group.id}`)
        if (absorbed.size > MAX_PARTIAL_DIRTY_ABSORBS) return 'all'
        grew = true
      }
      for (const edge of this.scene.edges.values()) {
        if (absorbed.has(`e:${edge.id}`)) continue
        const view = this.views.getEdge(edge.id)
        if (view === undefined || !view.isActive) continue
        const padded = view.paintBounds
        if (!isFiniteRect(padded)) continue
        if (!intersectsRect(padded, region) || containsRect(region, padded)) continue
        region = unionRect(region, padded)!
        absorbed.add(`e:${edge.id}`)
        if (absorbed.size > MAX_PARTIAL_DIRTY_ABSORBS) return 'all'
        grew = true
      }
      for (const path of this.scene.paths.values()) {
        if (absorbed.has(`p:${path.id}`)) continue
        const view = this.views.getPath(path.id)
        if (view === undefined || view.points.length < 2) continue
        const padded = view.paintBounds
        if (!isFiniteRect(padded)) continue
        if (!intersectsRect(padded, region) || containsRect(region, padded)) continue
        region = unionRect(region, padded)!
        absorbed.add(`p:${path.id}`)
        if (absorbed.size > MAX_PARTIAL_DIRTY_ABSORBS) return 'all'
        grew = true
      }
      for (const shapeNode of this.scene.shapeNodes.values()) {
        if (absorbed.has(`s:${shapeNode.id}`)) continue
        const view = this.views.getShapeNode(shapeNode.id)
        if (view === undefined || view.points.length < 2) continue
        const padded = view.paintBounds
        if (!isFiniteRect(padded)) continue
        if (!intersectsRect(padded, region) || containsRect(region, padded)) continue
        region = unionRect(region, padded)!
        absorbed.add(`s:${shapeNode.id}`)
        if (absorbed.size > MAX_PARTIAL_DIRTY_ABSORBS) return 'all'
        grew = true
      }
    }
    return region
  }

  /**
   * Incident edges plus far endpoints (full body). Edge AABB alone often clips
   * only a strip of the far node and leaves shadow/AA residuals.
   */
  private pushIncidentEdgeAndEndpointRects(
    into: Rect[] | undefined,
    nodeId: string,
  ): void {
    for (const edge of this.scene.edges.values()) {
      if (edge.from !== nodeId && edge.to !== nodeId) continue
      const edgeView = this.views.getEdge(edge.id)
      if (edgeView?.isActive === true) {
        this.pushPaintRect(into, edgeView.paintBounds)
      }
      this.pushEndpointPaintRect(into, edge.from === nodeId ? edge.to : edge.from)
    }
  }

  private pushEdgeEndpointRects(into: Rect[] | undefined, edgeId: string): void {
    const edge = this.scene.edges.get(edgeId)
    if (edge === undefined) return
    this.pushEndpointPaintRect(into, edge.from)
    this.pushEndpointPaintRect(into, edge.to)
  }

  private pushEndpointPaintRect(into: Rect[] | undefined, endpointId: string): void {
    const nodeView = this.views.getNode(endpointId)
    if (nodeView?.isActive === true) {
      this.pushPaintRect(into, nodeView.paintBounds)
      return
    }
    const groupView = this.views.getGroup(endpointId)
    if (groupView?.isActive !== true) return
    this.pushPaintRect(into, groupView.paintBounds)
  }

  private pushPaintRect(into: Rect[] | undefined, rect: Rect): void {
    if (into !== undefined) into.push(rect)
    else this.dirty.add(rect)
  }

  /**
   * Group band + visible members + incident edges (agent-remap topology).
   * Used so expand/collapse paints clear old cross-edge paths outside the band.
   */
  private captureGroupTopologyRects(groupId: string): Rect[] {
    const rects: Rect[] = []
    const groupView = this.views.getGroup(groupId)
    if (groupView?.isActive === true) rects.push(groupView.paintBounds)
    const group = this.scene.groups.get(groupId)
    if (group === undefined) return rects
    const members = new Set(listDescendantNodeIds(this.scene, group))
    for (const memberId of members) {
      const nodeView = this.views.getNode(memberId)
      if (nodeView?.isActive === true) rects.push(nodeView.paintBounds)
    }
    for (const edge of this.scene.edges.values()) {
      if (!members.has(edge.from) && !members.has(edge.to)) continue
      const edgeView = this.views.getEdge(edge.id)
      if (edgeView?.isActive === true) rects.push(edgeView.paintBounds)
    }
    return rects
  }

  /** Schedule root + overlay paint (camera, content, drag filter). */
  private scheduleScenePaint(): void {
    this.needsScenePaint = true
    this.needsOverlayPaint = true
  }

  private edgeHighlightFlags(edge: GraphEdge): { selected: boolean; hovered: boolean } {
    const hoverId = this.scene.hover
    const hoverIsNode = hoverId !== undefined && this.scene.nodes.has(hoverId)
    const relatedData = hoverIsNode
      && edge.kind === 'data'
      && (edge.from === hoverId || edge.to === hoverId)
    return {
      selected: this.scene.selectedIds.has(edge.id),
      hovered: hoverId === edge.id || relatedData,
    }
  }

  private paintOverlayPass(renderer: Renderer): void {
    const hoverId = this.scene.hover
    // Path / ShapeNode / Edge bodies highlight on root (layer order). Overlay
    // keeps node/group rings, tooltips, and edge overlay attachments only.
    // Skip toPaintView unless the element is selected or hovered (dense graphs).
    for (const edge of this.scene.edges.values()) {
      const flags = this.edgeHighlightFlags(edge)
      if (!flags.selected && !flags.hovered) continue
      const view = this.views.getEdge(edge.id)
      if (view === undefined || !view.isActive) continue
      const paint = view.toPaintView(flags.selected, flags.hovered)
      if (paint.overlayAttachments.length > 0) {
        renderer.drawOverlayAttachments?.(paint.overlayAttachments, paint.alpha)
      }
    }
    const selectedGroupIds: string[] = []
    const selectedNodeIds: string[] = []
    for (const id of this.scene.selectedIds) {
      if (this.scene.groups.has(id)) selectedGroupIds.push(id)
      else if (this.scene.nodes.has(id)) selectedNodeIds.push(id)
    }
    const bulkSelection =
      selectedGroupIds.length + selectedNodeIds.length > BULK_SELECTION_UI_CAP
    if (bulkSelection) {
      // OCC select-all: one union ring instead of N overlay strokes.
      let union: Rect | undefined
      for (const groupId of selectedGroupIds) {
        const view = this.views.getGroup(groupId)
        if (view === undefined || !view.isVisible) continue
        union = unionRect(union, view.bandBounds)
      }
      for (const nodeId of selectedNodeIds) {
        const view = this.views.getNode(nodeId)
        if (view === undefined || !view.isVisible) continue
        union = unionRect(union, view.bodyBounds)
      }
      if (union !== undefined) {
        renderer.drawSelectionOverlay(union)
      }
    } else {
      for (const groupId of selectedGroupIds) {
        this.paintGroupOverlay(renderer, groupId, true, hoverId === groupId)
      }
      for (const nodeId of selectedNodeIds) {
        this.paintNodeOverlay(renderer, nodeId, true, hoverId === nodeId)
      }
    }
    if (hoverId !== undefined && this.scene.groups.has(hoverId) && !this.scene.selectedIds.has(hoverId)) {
      this.paintGroupOverlay(renderer, hoverId, false, true)
    }
    if (hoverId !== undefined && this.scene.nodes.has(hoverId) && !this.scene.selectedIds.has(hoverId)) {
      this.paintNodeOverlay(renderer, hoverId, false, true)
    }
    this.chrome.paintAll(renderer)
  }

  private paintNodeOverlay(
    renderer: Renderer,
    nodeId: string,
    selected: boolean,
    hovered: boolean,
  ): void {
    const view = this.views.getNode(nodeId)
    if (view === undefined || !view.isVisible) return
    const paint = view.toPaintView(selected, hovered)
    const rotation: OverlayRotation | undefined = view.angle === 0
      ? undefined
      : { angle: view.angle, pivot: view.pivot }
    if (selected) {
      renderer.drawSelectionOverlay(view.bodyBounds, paint.selectStyle, paint.alpha, rotation)
    } else if (hovered) {
      renderer.drawHoverOverlay(view.bodyBounds, paint.hoverStyle, paint.alpha, rotation)
    }
    if (paint.overlayAttachments.length > 0) {
      renderer.drawOverlayAttachments?.(paint.overlayAttachments, paint.alpha)
    }
  }

  private paintGroupOverlay(
    renderer: Renderer,
    groupId: string,
    selected: boolean,
    hovered: boolean,
  ): void {
    const view = this.views.getGroup(groupId)
    if (view === undefined || !view.isVisible) return
    const paint = view.toPaintView(selected, hovered)
    const rotation: OverlayRotation | undefined = view.angle === 0
      ? undefined
      : { angle: view.angle, pivot: view.pivot }
    if (selected) {
      renderer.drawSelectionOverlay(view.bandBounds, paint.selectStyle, paint.alpha, rotation)
    } else if (hovered) {
      renderer.drawHoverOverlay(view.bandBounds, paint.hoverStyle, paint.alpha, rotation)
    }
    if (paint.overlayAttachments.length > 0) {
      renderer.drawOverlayAttachments?.(paint.overlayAttachments, paint.alpha)
    }
  }

  private validate(): void {
    const renderer: Renderer | null = this.renderer
    if (renderer === null) return
    const paintScene = this.needsScenePaint
    const paintOverlay = this.needsOverlayPaint || paintScene
    this.needsScenePaint = false
    this.needsOverlayPaint = false
    this.views.validateDirty(this.scene, { flowPhase: this.flowPhase })
    const cam = this.viewport.state
    if (this.renderMode === '3d') {
      const gl = renderer as Renderer & { setCamera3?: (c: GraphCamera3) => void }
      gl.setCamera3?.(this.camera3)
    }

    try {
      if (paintScene) {
        const snapshot = this.dirty.take()
        // Filtered drag paint must wipe the whole root layer; partial dirty would leave
        // stale pixels for skipped nodes/groups.
        const filter = this.gestures.dragPaintFilter
        let dirtyRects: Rect[] | 'all'
        if (filter !== undefined || snapshot.invalidateAll) {
          dirtyRects = 'all'
        } else if (snapshot.rect === undefined) {
          dirtyRects = 'all'
        } else if (this.expandPartialDirtyEnabled) {
          const expanded = this.expandPartialDirty(snapshot.rect)
          dirtyRects = expanded === 'all' ? 'all' : [expanded]
        } else {
          // Default: skip neighbor flood; keep twaver-style AA slop only.
          dirtyRects = [growRect(snapshot.rect, DIRTY_SEED_AA_GROW)]
        }
        // Partial dirty: skip draw calls whose bounds miss the cleared hole.
        // (Canvas clip alone still paid O(n) CPU; selection glow relies on this cull.)
        const cullRects = dirtyRects === 'all' ? undefined : dirtyRects
        // Skip draws outside the camera world rect once the view has a real CSS
        // size (happy-dom / pre-layout mounts often stay at the 1×1 default).
        const viewWorld = cam.width > 1 && cam.height > 1
          ? growRect(
            {
              x: cam.x,
              y: cam.y,
              width: cam.width / cam.zoom,
              height: cam.height / cam.zoom,
            },
            32 / cam.zoom,
          )
          : undefined
        const inDirty = (bounds: Rect): boolean => {
          if (viewWorld !== undefined && !intersectsRect(bounds, viewWorld)) return false
          if (cullRects === undefined) return true
          for (const rect of cullRects) {
            if (intersectsRect(bounds, rect)) return true
          }
          return false
        }
        renderer.beginFrame(cam, dirtyRects)
        // Paint bottom → top: document layers, then within each layer
        // filled surfaces → stroke paths → groups → edges → stroke shapeNodes → nodes.
        for (const layer of this.scene.paintLayers) {
          if (!isLayerVisible(layer)) continue
          this.paintLayerElements(layer.id, renderer, inDirty, filter)
        }
      } else if (paintOverlay) {
        // Discard stale scene dirty without painting root (overlay-only frame).
        this.dirty.take()
        renderer.beginFrame(cam, 'overlay')
      } else {
        return
      }
      this.paintOverlayPass(renderer)
      if (this.debugPaintRects) this.paintDebugElementBounds(renderer)
      renderer.endFrame()
    } catch {
      // Paint failed: schedule a full-frame retry next tick.
      this.dirty.markAll()
      this.scheduleScenePaint()
    }
  }

  /**
   * Collect per-view OBB sources + AABB envelopes onto the overlay (twaver `_debug`).
   * @param renderer - active frame renderer (camera transform still open).
   */
  private paintDebugElementBounds(renderer: Renderer): void {
    if (renderer.drawDebugElementBounds === undefined) return
    const elements: DebugElementBounds[] = []
    const push = (bounds: DebugElementBounds | undefined): void => {
      if (bounds !== undefined) elements.push(bounds)
    }
    for (const view of this.views.pathViews()) push(view.debugBounds())
    for (const view of this.views.shapeNodeViews()) push(view.debugBounds())
    for (const view of this.views.groupViews()) push(view.debugBounds())
    for (const view of this.views.edgeViews()) push(view.debugBounds())
    for (const view of this.views.nodeViews()) push(view.debugBounds())
    renderer.drawDebugElementBounds(elements)
  }

  /** Count one rAF tick toward the HUD FPS window; refresh the label ~1×/s. */
  private noteRafFrame(now: number): void {
    if (this.hudEl === null) return
    if (this.fpsWindowStartMs === 0) this.fpsWindowStartMs = now
    this.fpsFrameCount += 1
    const elapsed = now - this.fpsWindowStartMs
    if (elapsed >= 1000) {
      this.fpsDisplay = Math.round((this.fpsFrameCount * 1000) / elapsed)
      this.fpsFrameCount = 0
      this.fpsWindowStartMs = now
      this.syncViewStatsHud()
    }
  }

  /** Refresh the top-right Zoom / FPS HUD from camera + rAF counters. */
  private syncViewStatsHud(): void {
    if (this.hudEl === null) return
    const zoom = this.viewport.state.zoom
    this.hudEl.textContent = `Zoom ${zoom.toFixed(2)}\nFPS ${this.fpsDisplay}`
  }

  /**
   * Hit-test elements on one layer (top → bottom kind order within the layer).
   * @param layerId - resolved layer id.
   * @param world - world point.
   * @param zoom - camera zoom.
   * @param pad - path/edge hit pad in world px.
   */
  private hitTestOnLayer(
    layerId: string,
    world: { x: number; y: number },
    zoom: number,
    pad: number,
  ): { id: string; kind: HitKind } | undefined {
    const onLayer = (layerIdValue: string | undefined): boolean =>
      (layerIdValue ?? DEFAULT_LAYER_ID) === layerId

    const nodes = [...this.scene.nodes.values()]
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const node = nodes[i]!
      if (!onLayer(node.layerId)) continue
      const view = this.views.getNode(node.id)
      if (view === undefined || !view.isVisible) continue
      if (!hitRect(world, view.bounds, 2 / zoom)) continue
      const local = view.angle === 0
        ? world
        : inverseRotatePointAround(world, view.pivot, view.angle)
      if (hitRect(local, view.originalUnionBounds, 2 / zoom)) {
        return { id: node.id, kind: 'node' }
      }
    }

    const shapeNodes = [...this.scene.shapeNodes.values()]
    for (let i = shapeNodes.length - 1; i >= 0; i -= 1) {
      const shapeNode = shapeNodes[i]!
      if (!onLayer(shapeNode.layerId) || isFilledSurfaceShape(shapeNode)) continue
      const view = this.views.getShapeNode(shapeNode.id)
      if (view === undefined || view.points.length < 2) continue
      if (view.hit(world.x, world.y, pad)) {
        return { id: shapeNode.id, kind: 'shapeNode' }
      }
    }

    let bestId: string | undefined
    let bestDist = pad
    for (const edge of this.scene.edges.values()) {
      if (!onLayer(edge.layerId)) continue
      const view = this.views.getEdge(edge.id)
      if (view === undefined || !view.isActive) continue
      if (view.hitsAttachment(world)) {
        bestDist = 0
        bestId = edge.id
        continue
      }
      const dist = distanceToPolyline(world, view.points)
      if (dist <= bestDist) {
        bestDist = dist
        bestId = edge.id
      }
    }
    if (bestId !== undefined) return { id: bestId, kind: 'edge' }

    const groups = [...this.scene.groups.values()]
      .filter(g => onLayer(g.layerId))
      .sort((a, b) => {
        const depth = (id: string): number => {
          let d = 0
          let g = this.scene.groups.get(id)
          while (g?.parentId !== undefined) {
            d += 1
            g = this.scene.groups.get(g.parentId)
          }
          return d
        }
        return depth(b.id) - depth(a.id)
      })
    for (const group of groups) {
      const view = this.views.getGroup(group.id)
      if (view === undefined || !view.isVisible) continue
      if (!hitRect(world, view.bounds, 2 / zoom)) continue
      const local = view.angle === 0
        ? world
        : inverseRotatePointAround(world, view.pivot, view.angle)
      if (hitRect(local, view.bandBounds, 2 / zoom)) return { id: group.id, kind: 'group' }
    }

    const paths = [...this.scene.paths.values()]
    for (let i = paths.length - 1; i >= 0; i -= 1) {
      const path = paths[i]!
      if (!onLayer(path.layerId) || isFilledSurfacePath(path)) continue
      const view = this.views.getPath(path.id)
      if (view === undefined || view.points.length < 2) continue
      if (view.hit(world.x, world.y, pad)) return { id: path.id, kind: 'path' }
    }
    for (let i = paths.length - 1; i >= 0; i -= 1) {
      const path = paths[i]!
      if (!onLayer(path.layerId) || !isFilledSurfacePath(path)) continue
      const view = this.views.getPath(path.id)
      if (view === undefined || view.points.length < 2) continue
      if (view.hit(world.x, world.y, pad)) return { id: path.id, kind: 'path' }
    }
    for (let i = shapeNodes.length - 1; i >= 0; i -= 1) {
      const shapeNode = shapeNodes[i]!
      if (!onLayer(shapeNode.layerId) || !isFilledSurfaceShape(shapeNode)) continue
      const view = this.views.getShapeNode(shapeNode.id)
      if (view === undefined || view.points.length < 2) continue
      if (view.hit(world.x, world.y, pad)) {
        return { id: shapeNode.id, kind: 'shapeNode' }
      }
    }
    return undefined
  }

  /**
   * Paint one layer's elements (within-layer kind order).
   * @param layerId - resolved layer id.
   * @param renderer - paint backend.
   * @param inDirty - dirty-rect cull.
   * @param filter - optional live-drag filter (nodes/edges only).
   */
  private paintLayerElements(
    layerId: string,
    renderer: Renderer,
    inDirty: (bounds: Rect) => boolean,
    filter: ReadonlySet<string> | undefined,
  ): void {
    const onLayer = (layerIdValue: string | undefined): boolean =>
      (layerIdValue ?? DEFAULT_LAYER_ID) === layerId

    const hoverId = this.scene.hover
    if (filter === undefined) {
      for (const shapeNode of this.scene.shapeNodes.values()) {
        if (!onLayer(shapeNode.layerId) || !isFilledSurfaceShape(shapeNode)) continue
        const view = this.views.getShapeNode(shapeNode.id)
        if (view === undefined || view.points.length < 2) continue
        if (!inDirty(view.paintBounds)) continue
        renderer.drawShapeNode(shapeNode, view.toPaintView(
          this.scene.selectedIds.has(shapeNode.id),
          hoverId === shapeNode.id,
        ))
      }
      for (const path of this.scene.paths.values()) {
        if (!onLayer(path.layerId) || !isFilledSurfacePath(path)) continue
        const view = this.views.getPath(path.id)
        if (view === undefined || view.points.length < 2) continue
        if (!inDirty(view.paintBounds)) continue
        renderer.drawPath(path, view.toPaintView(
          this.scene.selectedIds.has(path.id),
          hoverId === path.id,
        ))
      }
      for (const path of this.scene.paths.values()) {
        if (!onLayer(path.layerId) || isFilledSurfacePath(path)) continue
        const view = this.views.getPath(path.id)
        if (view === undefined || view.points.length < 2) continue
        if (!inDirty(view.paintBounds)) continue
        renderer.drawPath(path, view.toPaintView(
          this.scene.selectedIds.has(path.id),
          hoverId === path.id,
        ))
      }
      for (const group of this.scene.groups.values()) {
        if (!onLayer(group.layerId)) continue
        const view = this.views.getGroup(group.id)
        if (view === undefined || !view.isVisible) continue
        if (!inDirty(view.paintBounds)) continue
        const selected = this.scene.selectedIds.has(group.id)
        const hovered = hoverId === group.id
        renderer.drawGroup(group, view.toPaintView(selected, hovered))
      }
    }
    for (const edge of this.scene.edges.values()) {
      if (!onLayer(edge.layerId)) continue
      if (filter !== undefined && !filter.has(edge.from) && !filter.has(edge.to)) continue
      const view = this.views.getEdge(edge.id)
      if (view === undefined || !view.isActive) continue
      if (!inDirty(view.paintBounds)) continue
      // Select/hover stroke on root with the layer (not overlay) so upper layers win.
      const flags = this.edgeHighlightFlags(edge)
      renderer.drawEdge(edge, view.toPaintView(flags.selected, flags.hovered))
    }
    if (filter === undefined) {
      for (const shapeNode of this.scene.shapeNodes.values()) {
        if (!onLayer(shapeNode.layerId) || isFilledSurfaceShape(shapeNode)) continue
        const view = this.views.getShapeNode(shapeNode.id)
        if (view === undefined || view.points.length < 2) continue
        if (!inDirty(view.paintBounds)) continue
        renderer.drawShapeNode(shapeNode, view.toPaintView(
          this.scene.selectedIds.has(shapeNode.id),
          hoverId === shapeNode.id,
        ))
      }
    }
    for (const node of this.scene.nodes.values()) {
      if (!onLayer(node.layerId)) continue
      if (filter !== undefined && !filter.has(node.id)) continue
      const view = this.views.getNode(node.id)
      if (view === undefined || !view.isVisible) continue
      if (!inDirty(view.paintBounds)) continue
      renderer.drawNode(node, view.toPaintView(
        this.scene.selectedIds.has(node.id),
        this.scene.hover === node.id,
      ))
    }
  }

}

/** Whether a rect has finite x/y/width/height (NaN/±Infinity fail paint expand). */
function isFiniteRect(rect: Rect): boolean {
  return (
    Number.isFinite(rect.x)
    && Number.isFinite(rect.y)
    && Number.isFinite(rect.width)
    && Number.isFinite(rect.height)
  )
}

/**
 * Closed Path with fill — within-layer underlay (under stroke paths on same layer).
 * Open paths ignore fill in paint; only explicit `closed: true` qualifies.
 */
function isFilledSurfacePath(path: GraphPath): boolean {
  return path.closed === true && path.style?.fill !== undefined
}

/**
 * Closed ShapeNode with fill — within-layer underlay.
 * ShapeNode omitted `closed` ≡ closed (`true`).
 */
function isFilledSurfaceShape(shapeNode: GraphShapeNode): boolean {
  return shapeNode.closed !== false && shapeNode.style?.fill !== undefined
}

/** Content union bounds for fit. */
export function contentBounds(scene: GraphScene): Rect | undefined {
  let bounds: Rect | undefined
  for (const path of scene.paths.values()) {
    if (path.points.length < 2) continue
    let box: Rect | undefined
    for (const p of path.points) {
      const pad = 4
      const r = { x: p.x - pad, y: p.y - pad, width: pad * 2, height: pad * 2 }
      box = unionRect(box, r)
    }
    if (box !== undefined) bounds = unionRect(bounds, box)
  }
  for (const node of scene.nodes.values()) {
    bounds = unionRect(bounds, nodeBounds(node))
  }
  for (const group of scene.groups.values()) {
    // Expanded auto-fit bands follow member positions, not the declared x/y/w/h.
    bounds = unionRect(bounds, group.expanded === true
      ? computeGroupBandBounds(scene, group)
      : groupBounds(group))
  }
  return bounds
}

/** Stable key for a SubNetwork stack path (enter/exit camera memory). */
function networkPathKey(stack: readonly string[]): string {
  return stack.join('\0')
}
