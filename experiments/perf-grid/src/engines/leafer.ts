import '@leafer-in/viewport'
import { Box, DragEvent, Group, Leafer, Path, PointerEvent } from 'leafer-ui'
import { NODE_SIZE, buildGrid } from '../scenario.ts'
import { LINK_STROKE, NODE_FILL, NODE_STROKE, STAGE_BG } from '../theme.ts'
import type { CreateOptions, CreateResult, EngineDriver } from './types.ts'

type LinkPair = {
  readonly fromId: string
  readonly toId: string
}

const NODE_STROKE_WIDTH = 1
/** Match aitopo Canvas2DRenderer defaults (perf-grid disables select glow). */
const SELECT_STROKE = '#3b82f6'
const SELECT_STROKE_WIDTH = 2
const HOVER_STROKE = 'rgba(59, 130, 246, 0.65)'
const HOVER_STROKE_WIDTH = 1.5

export function createLeaferDriver(): EngineDriver {
  let leafer: Leafer | null = null
  let world: Group | null = null
  let host: HTMLElement | null = null
  let linksPath: Path | null = null
  let nodesById = new Map<string, Box>()
  let linkPairs: readonly LinkPair[] = []
  let selected: Box | null = null

  const rebuildLinks = (): void => {
    if (!linksPath) return
    let d = ''
    for (const l of linkPairs) {
      const from = nodesById.get(l.fromId)
      const to = nodesById.get(l.toId)
      if (!from || !to) continue
      const x1 = Number(from.x) + NODE_SIZE / 2
      const y1 = Number(from.y) + NODE_SIZE / 2
      const x2 = Number(to.x) + NODE_SIZE / 2
      const y2 = Number(to.y) + NODE_SIZE / 2
      d += `M ${x1} ${y1} L ${x2} ${y2} `
    }
    linksPath.path = d
  }

  const paintIdle = (box: Box): void => {
    box.stroke = NODE_STROKE
    box.strokeWidth = NODE_STROKE_WIDTH
  }

  const paintSelected = (box: Box): void => {
    // Solid blue ring — same default as aitopo drawSelectionOverlay (`#3b82f6`, width 2).
    box.stroke = SELECT_STROKE
    box.strokeWidth = SELECT_STROKE_WIDTH
  }

  const clearSelection = (): void => {
    if (!selected) return
    paintIdle(selected)
    selected = null
  }

  const selectBox = (box: Box): void => {
    if (selected === box) return
    clearSelection()
    selected = box
    paintSelected(box)
  }

  const isNodeBox = (target: unknown): target is Box => {
    if (!target || typeof target !== 'object') return false
    const id = (target as { id?: string }).id
    return typeof id === 'string' && nodesById.has(id)
  }

  return {
    id: 'leafer',
    label: 'LeaferUI',

    mount(el) {
      host = el
      el.replaceChildren()
      leafer = new Leafer({
        view: el,
        type: 'viewport',
        fill: STAGE_BG,
        wheel: { zoomMode: true, zoomSpeed: 0.55, preventDefault: true },
        zoom: { min: 0.01, max: 64 },
        // Empty-canvas drag pans; node Boxes are draggable and take the hit first.
        move: { dragEmpty: true, dragOut: true },
      })
      world = new Group({ name: 'world' })
      leafer.add(world)

      leafer.on(PointerEvent.TAP, e => {
        const target = e.target
        if (isNodeBox(target)) {
          selectBox(target)
          return
        }
        // Tap empty / links → clear (aitopo deselect on empty).
        clearSelection()
      })
    },

    create(opts: CreateOptions) {
      if (!world) throw new Error('leafer not mounted')
      clearSelection()
      world.clear()
      nodesById = new Map()
      const grid = buildGrid(opts.rows, opts.cols)
      console.time('leafer:createData')

      linkPairs = opts.withLinks
        ? grid.links.map(l => ({ fromId: l.fromId, toId: l.toId }))
        : []

      linksPath = opts.withLinks
        ? new Path({
            path: '',
            stroke: LINK_STROKE,
            strokeWidth: 1,
            hittable: false,
          })
        : null

      const nodesGroup = new Group({ name: 'nodes' })
      for (const n of grid.nodes) {
        const box = new Box({
          id: n.id,
          x: n.x,
          y: n.y,
          width: NODE_SIZE,
          height: NODE_SIZE,
          fill: NODE_FILL,
          stroke: NODE_STROKE,
          strokeWidth: NODE_STROKE_WIDTH,
          draggable: true,
          cursor: 'move',
          // Match aitopo drawHoverOverlay default color (dashed ring ≈ solid here).
          hoverStyle: {
            stroke: HOVER_STROKE,
            strokeWidth: HOVER_STROKE_WIDTH,
          },
        })
        if (opts.withLinks) {
          // Keep neighbor links glued while dragging (aitopo / twaver edge follow).
          box.on(DragEvent.DRAG, () => {
            rebuildLinks()
          })
        }
        // Keep select chrome while dragging the active node.
        box.on(DragEvent.START, () => {
          selectBox(box)
        })
        nodesById.set(n.id, box)
        nodesGroup.add(box)
      }

      if (linksPath) {
        rebuildLinks()
        world.add(linksPath)
      }
      world.add(nodesGroup)
      console.timeEnd('leafer:createData')
      return {
        nodes: grid.nodes.length,
        links: linkPairs.length,
      } satisfies CreateResult
    },

    clear() {
      clearSelection()
      world?.clear()
      nodesById = new Map()
      linkPairs = []
      linksPath = null
    },

    destroy() {
      clearSelection()
      leafer?.destroy()
      leafer = null
      world = null
      nodesById = new Map()
      linkPairs = []
      linksPath = null
      host?.replaceChildren()
      host = null
    },
  }
}
