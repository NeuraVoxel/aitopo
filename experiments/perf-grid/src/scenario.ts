/** Shared N×N grid topology (Performance.html spacing). */

export const GRID_SIZES = [
  '10',
  '20',
  '50',
  '60',
  '70',
  '80',
  '90',
  '100',
  '200',
  '300',
  '400',
  '500',
  '1000',
] as const

export const SPACING = 70
export const ORIGIN = 30
/** Node body size — fits under 70px pitch. */
export const NODE_SIZE = 40

export type Pt = { readonly x: number; readonly y: number }

export type GridNode = {
  readonly id: string
  readonly row: number
  readonly col: number
  readonly x: number
  readonly y: number
}

export type GridLink = {
  readonly id: string
  readonly fromId: string
  readonly toId: string
  readonly from: Pt
  readonly to: Pt
}

export type GridTopology = {
  readonly rows: number
  readonly cols: number
  readonly nodes: readonly GridNode[]
  readonly links: readonly GridLink[]
}

export function nodeId(row: number, col: number): string {
  return `n-${row}-${col}`
}

export function nodeCenter(row: number, col: number): Pt {
  return {
    x: ORIGIN + col * SPACING + NODE_SIZE / 2,
    y: ORIGIN + row * SPACING + NODE_SIZE / 2,
  }
}

export function nodeTopLeft(row: number, col: number): Pt {
  return {
    x: ORIGIN + col * SPACING,
    y: ORIGIN + row * SPACING,
  }
}

/** Enumerate grid nodes + horizontal/vertical neighbor links (same as Performance.html). */
export function buildGrid(rows: number, cols: number): GridTopology {
  const nodes: GridNode[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tl = nodeTopLeft(r, c)
      nodes.push({ id: nodeId(r, c), row: r, col: c, x: tl.x, y: tl.y })
    }
  }

  const links: GridLink[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c > 0) {
        links.push({
          id: `e-h-${r}-${c}`,
          fromId: nodeId(r, c),
          toId: nodeId(r, c - 1),
          from: nodeCenter(r, c),
          to: nodeCenter(r, c - 1),
        })
      }
      if (r > 0) {
        links.push({
          id: `e-v-${r}-${c}`,
          fromId: nodeId(r, c),
          toId: nodeId(r - 1, c),
          from: nodeCenter(r, c),
          to: nodeCenter(r - 1, c),
        })
      }
    }
  }

  return { rows, cols, nodes, links }
}

export function linkCount(rows: number, cols: number): number {
  // horizontal per row: cols-1; vertical per col: rows-1
  return rows * Math.max(0, cols - 1) + cols * Math.max(0, rows - 1)
}
