import { boxNode, emptyWebglDoc, webglSample } from './shared.ts'

export const webglProjectionSample = webglSample({
  id: 'webgl-projection',
  title: 'Projection · ortho ↔ perspective',
  description:
    'Pedagogy sample: Ortho for topology edit, Perspective + orbit for inspect. Same GraphDocument.',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Projection', kind: 'custom' },
    nodes: [
      boxNode('center', 200, 140, { label: 'center', w: 56, h: 56, d: 40 }),
      boxNode('n', 200, 40, { label: 'N', w: 40, h: 32 }),
      boxNode('e', 340, 140, { label: 'E', w: 40, h: 32 }),
      boxNode('s', 200, 260, { label: 'S', w: 40, h: 32 }),
      boxNode('w', 60, 140, { label: 'W', w: 40, h: 32 }),
    ],
    edges: [
      { id: 'en', from: 'center', to: 'n' },
      { id: 'ee', from: 'center', to: 'e' },
      { id: 'es', from: 'center', to: 's' },
      { id: 'ew', from: 'center', to: 'w' },
    ],
    camera3: {
      position: { x: 200, y: -480, z: 360 },
      target: { x: 200, y: 140, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 46,
    },
  }),
})
