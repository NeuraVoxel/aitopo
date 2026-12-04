import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

export const webglFlowLinearSample = webglSample({
  id: 'webgl-flow-linear',
  title: 'Flow · linear',
  description:
    'Simple flowchart on WebGL — readable in Ortho, inspectable in Perspective (tier G).',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Flow linear', kind: 'custom' },
    nodes: [
      boxNode('start', 40, 120, { type: 'start', label: 'Start', w: 72, h: 40 }),
      boxNode('step1', 160, 120, { type: 'step', label: 'Step 1', w: 72, h: 40 }),
      boxNode('step2', 280, 120, { type: 'step', label: 'Step 2', w: 72, h: 40 }),
      boxNode('end', 400, 120, { type: 'end', label: 'End', w: 72, h: 40 }),
    ],
    edges: [
      { id: 'e1', from: 'start', to: 'step1', kind: 'flow' },
      { id: 'e2', from: 'step1', to: 'step2', kind: 'flow' },
      { id: 'e3', from: 'step2', to: 'end', kind: 'flow' },
    ],
    camera3: {
      position: { x: 240, y: -300, z: 260 },
      target: { x: 240, y: 140, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
