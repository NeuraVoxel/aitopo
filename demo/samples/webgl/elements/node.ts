import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

export const webglNodeSample = webglSample({
  id: 'webgl-node',
  title: 'Node · pose / size3',
  description: 'Nodes with pose + size3 on WebGL (boxes). Ortho edit, Perspective inspect.',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Node', kind: 'custom' },
    nodes: [
      boxNode('n1', 60, 60, { label: 'flat', w: 56, h: 40, d: 20 }),
      boxNode('n2', 180, 80, { label: 'tall', w: 40, h: 40, d: 80, z: 0 }),
      boxNode('n3', 300, 100, { label: 'yaw', w: 64, h: 32, d: 24, yaw: 35 }),
      boxNode('n4', 420, 60, { label: 'elevated', w: 48, h: 48, d: 48, z: 40 }),
    ],
    camera3: {
      position: { x: 260, y: -400, z: 280 },
      target: { x: 240, y: 80, z: 20 },
      up: { x: 0, y: 0, z: 1 },
      fov: 48,
    },
  }),
})
