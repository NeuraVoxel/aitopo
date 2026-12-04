/**
 * Presenter lookup keys from document elements.
 *
 * Locked contract (render-mode plan):
 * - Node → `node.type`
 * - Edge → `edge.kind ?? 'edge'`
 * - Group → `group.kind ?? 'group'`
 */

/** Presenter key for a node (`type` is required on GraphNode). */
export function presenterKeyForNode(node: { readonly type: string }): string {
  return node.type
}

/** Presenter key for an edge; omitted `kind` → geometric `"edge"`. */
export function presenterKeyForEdge(edge: { readonly kind?: string }): string {
  return edge.kind ?? 'edge'
}

/** Presenter key for a group; omitted `kind` → geometric `"group"`. */
export function presenterKeyForGroup(group: { readonly kind?: string }): string {
  return group.kind ?? 'group'
}
