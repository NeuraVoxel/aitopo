import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

export const webglHelloSample = webglSample({
  id: 'webgl-hello',
  title: 'Hello (WebGL)',
  description:
    'Same document on WebGLRuntime — toggle Ortho ↔ Perspective (tier G boxes).',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Hello', kind: 'custom' },
    nodes: [
      boxNode('a', 80, 40, { label: 'From', type: 'agent' }),
      boxNode('b', 280, 140, { label: 'To', type: 'agent', yaw: 20 }),
    ],
    edges: [{ id: 'e1', from: 'a', to: 'b', label: 'link' }],
    camera3: {
      position: { x: 200, y: -360, z: 320 },
      target: { x: 180, y: 90, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
