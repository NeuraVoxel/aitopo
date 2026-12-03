import { Network, type GraphDocument, type GraphEdge, type GraphNode } from '@neuravoxel/aitopo'
import { NODE_SIZE, buildGrid } from '../scenario.ts'
import { LINK_STROKE, NODE_FILL, NODE_STROKE, STAGE_BG } from '../theme.ts'
import type { CreateOptions, EngineDriver } from './types.ts'

/**
 * Extreme-throughput chrome for the compare harness:
 * no body shadow, no select/hover glow/blur, no icons.
 */
const PERF_NODE_STYLE = {
  showIcon: false,
  shadow: null,
  select: { glow: false, glowBlur: 0 },
  hover: { glow: false, glowBlur: 0 },
} as const

/** Lean edges: straight stroke only — no arrows, flow dash anim, or bundle fan. */
const PERF_EDGE_STYLE = {
  route: 'straight' as const,
  arrowFrom: false,
  arrowTo: false,
  lineWidth: 1,
  stroke: LINK_STROKE,
  flow: false,
  bundle: false,
  select: { glow: false, glowBlur: 0 },
  hover: { glow: false, glowBlur: 0 },
}

export function createAitopoDriver(): EngineDriver {
  let network: Network | null = null
  let host: HTMLElement | null = null

  return {
    id: 'aitopo',
    label: 'aitopo',

    mount(el) {
      host = el
      el.replaceChildren()
      network = new Network({
        // Dense-grid paint path (AA grow only; skip neighbor flood absorb).
        // All of this is host options / document chrome — no src/ engine edits.
        expandPartialDirty: false,
        showNodeIcons: false,
        debugPaintRects: false,
        // Experiment chrome owns the shared FPS badge for all three engines.
        viewStatsVisible: false,
      })
      network.mount(el)
      // clearRect is transparent — pin opaque white so zoom-out matches Leafer/twaver.
      const stage = el.querySelector('.aitopo-view')
      if (stage instanceof HTMLElement) stage.style.background = STAGE_BG
      // Pan / zoom / select / move only — no bend / resize / Alt-create edit pack.
      network.setEditing(false)
      network.load(emptyDoc())
    },

    create(opts: CreateOptions) {
      if (!network) throw new Error('aitopo not mounted')
      const grid = buildGrid(opts.rows, opts.cols)
      const nodes: GraphNode[] = grid.nodes.map(n => ({
        id: n.id,
        type: 'node',
        label: '',
        x: n.x,
        y: n.y,
        w: NODE_SIZE,
        h: NODE_SIZE,
        style: PERF_NODE_STYLE,
        data: { fill: NODE_FILL, stroke: NODE_STROKE },
      }))
      const edges: GraphEdge[] = opts.withLinks
        ? grid.links.map(l => ({
            id: l.id,
            from: l.fromId,
            to: l.toId,
            style: PERF_EDGE_STYLE,
          }))
        : []
      const doc: GraphDocument = {
        version: 1,
        meta: { title: 'Perf grid', kind: 'custom' },
        nodes,
        edges,
        groups: [],
      }
      console.time('aitopo:createData')
      network.load(doc)
      console.timeEnd('aitopo:createData')
      return { nodes: nodes.length, links: edges.length }
    },

    clear() {
      network?.load(emptyDoc())
    },

    destroy() {
      network?.destroy()
      network = null
      host?.replaceChildren()
      host = null
    },
  }
}

function emptyDoc(): GraphDocument {
  return {
    version: 1,
    meta: { title: 'Perf grid', kind: 'custom' },
    nodes: [],
    edges: [],
    groups: [],
  }
}
