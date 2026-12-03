import { PointerEvent } from 'leafer-ui'

export type HitMeta = {
  readonly id: string
  readonly kind: string
  readonly panel: 'sd' | 'hd'
  readonly detail: string
}

type Leaf = {
  id?: string
  cursor?: string
  draggable?: boolean
  hitChildren?: boolean
  hoverStyle?: Record<string, unknown>
  stroke?: string
  strokeWidth?: number
  opacity?: number
  on?: (type: unknown, handler: (e: { readonly target?: Leaf }) => void) => void
}

const META = new WeakMap<object, HitMeta>()
const HIGHLIGHT = new WeakMap<object, Leaf>()

let selected: Leaf | null = null
let selectedStroke: string | undefined
let selectedStrokeWidth: number | undefined
let selectedHighlight: Leaf | null = null

export function tagInteractive(
  leaf: Leaf,
  meta: HitMeta,
  opts?: { readonly draggable?: boolean; readonly highlight?: Leaf },
): void {
  META.set(leaf, meta)
  leaf.id = meta.id
  leaf.cursor = opts?.draggable ? 'move' : 'pointer'
  if (opts?.draggable) leaf.draggable = true
  const paint = opts?.highlight ?? leaf
  if (opts?.highlight) HIGHLIGHT.set(leaf, opts.highlight)
  paint.hoverStyle = {
    stroke: '#00f6ff',
    strokeWidth: Math.max(2, Number(paint.strokeWidth ?? 1.5) + 1),
    opacity: Math.min(1, Number(paint.opacity ?? 1) * 1.15 + 0.08),
  }
}

export function metaOf(leaf: unknown): HitMeta | undefined {
  if (!leaf || typeof leaf !== 'object') return undefined
  return META.get(leaf)
}

export function wireSelection(
  root: Leaf,
  onSelect: (meta: HitMeta | null, leaf: Leaf | null) => void,
): void {
  root.on?.(PointerEvent.TAP, e => {
    const target = e.target
    const meta = metaOf(target)
    if (!meta || !target) {
      clearSelection()
      onSelect(null, null)
      return
    }
    if (selected && selected !== target) restoreSelected()
    selected = target
    selectedHighlight = HIGHLIGHT.get(target) ?? target
    selectedStroke = selectedHighlight.stroke
    selectedStrokeWidth = selectedHighlight.strokeWidth
    selectedHighlight.stroke = '#5C48F6'
    selectedHighlight.strokeWidth = Math.max(2.5, Number(selectedHighlight.strokeWidth ?? 1.5) + 1.5)
    onSelect(meta, target)
  })
}

function restoreSelected(): void {
  if (!selected || !selectedHighlight) {
    selected = null
    selectedHighlight = null
    selectedStroke = undefined
    selectedStrokeWidth = undefined
    return
  }
  if (selectedStroke !== undefined) selectedHighlight.stroke = selectedStroke
  if (selectedStrokeWidth !== undefined) selectedHighlight.strokeWidth = selectedStrokeWidth
  selected = null
  selectedHighlight = null
  selectedStroke = undefined
  selectedStrokeWidth = undefined
}

export function clearSelection(): void {
  restoreSelected()
}
