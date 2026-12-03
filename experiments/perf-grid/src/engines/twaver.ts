/**
 * twaver driver — mirrors SDK2D Performance.html (Node grid + Link + paintBottom batch).
 * Loads UMD bundle from /vendor/twaver.js (Vite middleware).
 */
import { NODE_SIZE, ORIGIN, SPACING } from '../scenario.ts'
import { LINK_STROKE, NODE_FILL, NODE_STROKE, STAGE_BG } from '../theme.ts'
import type { CreateOptions, CreateResult, EngineDriver } from './types.ts'

type TwaverNs = {
  ElementBox: new () => TwaverBox
  Node: new (id?: string) => TwaverNode
  Link: new (from: TwaverNode, to: TwaverNode) => TwaverLink
  List: new () => {
    add(item: unknown): void
    forEach(fn: (item: unknown) => void, scope?: unknown): void
  }
  Styles: { setStyle(key: string, value: unknown): void; getStyle(key: string): unknown }
  vector: {
    Network: new (box: TwaverBox) => TwaverNetwork
    LinkUI: new (...args: unknown[]) => TwaverUI
  }
}

type TwaverBox = {
  clear(): void
  add(el: unknown): void
}

type TwaverNode = {
  setName(name: string): void
  setLocation(x: number, y: number): void
  setSize?(w: number, h: number): void
  setStyle(key: string, value: unknown): TwaverNode
  getId(): string
}

type TwaverLink = unknown

type TwaverNetwork = {
  getView(): HTMLElement
  setZoom(z: number): void
  setToolTipEnabled(v: boolean): void
  setZoomVisibilityThresholds(v: Record<string, number>): void
  isVisible: (element: unknown) => boolean
  _isInView: (ui: unknown, realRect: unknown) => boolean
  paintBottom: (ctx: CanvasRenderingContext2D, dirtyRect: unknown) => void
  _elementUIMap: Record<string, TwaverUI>
  addViewListener(fn: (e: { kind: string }) => void): void
  adjustBounds?(rect: { x: number; y: number; width: number; height: number }): void
}

type TwaverUI = {
  getZoomViewRect(): { x: number; y: number; width: number; height: number } | null | undefined
  getFromPoint(): { x: number; y: number } | null | undefined
  getToPoint(): { x: number; y: number } | null | undefined
}

declare global {
  interface Window {
    twaver?: TwaverNs
    _twaver?: { math: { intersects(a: unknown, b: unknown): boolean } }
  }
}

let loadPromise: Promise<TwaverNs> | null = null

export function loadTwaver(): Promise<TwaverNs> {
  if (window.twaver) return Promise.resolve(window.twaver)
  if (loadPromise) return loadPromise
  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-perf-twaver]')
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.twaver) resolve(window.twaver)
        else reject(new Error('twaver global missing after script load'))
      })
      existing.addEventListener('error', () => reject(new Error('Failed to load /vendor/twaver.js')))
      return
    }
    const script = document.createElement('script')
    script.src = '/vendor/twaver.js'
    script.async = true
    script.dataset.perfTwaver = '1'
    script.onload = () => {
      if (window.twaver) resolve(window.twaver)
      else reject(new Error('twaver global missing after script load'))
    }
    script.onerror = () => reject(new Error('Failed to load /vendor/twaver.js — set TWAVER_JS'))
    document.head.appendChild(script)
  })
  return loadPromise
}

export function createTwaverDriver(): EngineDriver {
  let tw: TwaverNs | null = null
  let box: TwaverBox | null = null
  let network: TwaverNetwork | null = null
  let host: HTMLElement | null = null
  let viewEl: HTMLElement | null = null
  let resizeObs: ResizeObserver | null = null

  /** twaver `adjustBounds` requires a rect — bare call crashes on `rect.x`. */
  const syncBounds = (): void => {
    if (!network || !host) return
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    network.adjustBounds?.({ x: 0, y: 0, width, height })
  }

  return {
    id: 'twaver',
    label: 'twaver',

    async mount(el) {
      host = el
      el.replaceChildren()
      tw = await loadTwaver()
      box = new tw.ElementBox()
      network = new tw.vector.Network(box)
      const LinkUI = tw.vector.LinkUI

      // Performance.html: batch-stroke links in paintBottom; skip per-link UI culling.
      network.setZoomVisibilityThresholds({
        link: 0.15,
        label: 0.8,
        label2: 0.8,
        alarmBallon: 0.6,
      })
      network.isVisible = () => true
      network._isInView = (ui, realRect) => {
        if (ui instanceof LinkUI) return false
        const zoomRect =
          typeof (ui as TwaverUI).getZoomViewRect === 'function'
            ? (ui as TwaverUI).getZoomViewRect()
            : null
        const math = window._twaver?.math
        if (!math || !zoomRect) return true
        return math.intersects(realRect, zoomRect)
      }
      network.paintBottom = (ctx, dirtyRect) => {
        if (!network || !tw) return
        ctx.strokeStyle = LINK_STROKE
        ctx.lineWidth = Number(tw.Styles.getStyle('link.width') ?? 1)
        ctx.beginPath()
        const math = window._twaver?.math
        for (const id of Object.keys(network._elementUIMap)) {
          const ui = network._elementUIMap[id]
          if (!ui || !(ui instanceof LinkUI)) continue
          const zoomRect = ui.getZoomViewRect?.()
          // Links skip _isInView validate; zoomRect may be unset — still stroke when possible.
          if (math && zoomRect && !math.intersects(dirtyRect, zoomRect)) continue
          const fromPoint = ui.getFromPoint?.()
          const toPoint = ui.getToPoint?.()
          if (!fromPoint || !toPoint) continue
          ctx.moveTo(fromPoint.x, fromPoint.y)
          ctx.lineTo(toPoint.x, toPoint.y)
        }
        ctx.stroke()
      }
      network.setToolTipEnabled(false)
      tw.Styles.setStyle('link.width', 1)
      tw.Styles.setStyle('link.color', LINK_STROKE)

      network.addViewListener(e => {
        if (e.kind === 'validateStart') console.time('twaver:refresh')
        if (e.kind === 'validateEnd') console.timeEnd('twaver:refresh')
      })

      // Size via adjustBounds({x,y,width,height}) — Performance.html uses BorderPane
      // for the same effect; we pass host client rect directly.
      viewEl = network.getView()
      viewEl.style.position = 'absolute'
      viewEl.style.left = '0'
      viewEl.style.top = '0'
      viewEl.style.background = STAGE_BG
      el.appendChild(viewEl)

      resizeObs?.disconnect()
      resizeObs = new ResizeObserver(() => syncBounds())
      resizeObs.observe(el)
      syncBounds()
    },

    create(opts: CreateOptions) {
      if (!tw || !box || !network) throw new Error('twaver not mounted')
      const { rows, cols, withLinks } = opts
      box.clear()
      network.setZoom(1)
      syncBounds()
      console.time('twaver:createData')

      const nodes: TwaverNode[] = []
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          // Plain vector rect — same visual as aitopo GraphNode (white / gray, no icon).
          const node = new tw.Node(`n-${j}-${i}`)
          node.setName('')
          node.setLocation(ORIGIN + i * SPACING, ORIGIN + j * SPACING)
          node.setSize?.(NODE_SIZE, NODE_SIZE)
          node
            .setStyle('body.type', 'vector')
            .setStyle('vector.shape', 'rectangle')
            .setStyle('vector.fill', true)
            .setStyle('vector.fill.color', NODE_FILL)
            .setStyle('vector.outline.width', 1)
            .setStyle('vector.outline.color', NODE_STROKE)
            .setStyle('label.alpha', 0)
            .setStyle('select.style', 'border')
            .setStyle('select.color', '#3b82f6')
            .setStyle('select.width', 2)
          box.add(node)
          nodes.push(node)
        }
      }

      let links = 0
      if (withLinks) {
        const linkList = new tw.List()
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const index = i + j * cols
            if (i > 0) {
              linkList.add(new tw.Link(nodes[index]!, nodes[index - 1]!))
            }
            if (j > 0) {
              linkList.add(new tw.Link(nodes[index]!, nodes[index - cols]!))
            }
          }
        }
        linkList.forEach(link => {
          box!.add(link)
        })
        links = rows * Math.max(0, cols - 1) + cols * Math.max(0, rows - 1)
      }

      console.timeEnd('twaver:createData')
      syncBounds()
      return {
        nodes: rows * cols,
        links,
      } satisfies CreateResult
    },

    clear() {
      box?.clear()
      network?.setZoom(1)
      syncBounds()
    },

    destroy() {
      resizeObs?.disconnect()
      resizeObs = null
      box?.clear()
      network = null
      box = null
      tw = null
      viewEl = null
      host?.replaceChildren()
      host = null
    },
  }
}
