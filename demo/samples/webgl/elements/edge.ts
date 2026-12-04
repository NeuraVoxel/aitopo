import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

export const webglEdgeSample = webglSample({
  id: 'webgl-edge',
  title: 'Edge · lines',
  description: 'Polyline edges between boxes on WebGL (tier G lines).',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Edge', kind: 'custom' },
    nodes: [
      boxNode('a', 40, 80, { label: 'A' }),
      boxNode('b', 200, 40, { label: 'B' }),
      boxNode('c', 200, 160, { label: 'C' }),
      boxNode('d', 360, 100, { label: 'D' }),
    ],
    edges: [
      { id: 'e1', from: 'a', to: 'b', label: 'ab' },
      { id: 'e2', from: 'a', to: 'c', label: 'ac' },
      { id: 'e3', from: 'b', to: 'd' },
      { id: 'e4', from: 'c', to: 'd', kind: 'flow' },
    ],
    camera3: {
      position: { x: 220, y: -380, z: 300 },
      target: { x: 200, y: 100, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
