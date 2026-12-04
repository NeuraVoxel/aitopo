import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

export const webglGroupSample = webglSample({
  id: 'webgl-group',
  title: 'Group · band',
  description: 'Group band + member nodes on WebGL.',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Group', kind: 'custom' },
    nodes: [
      boxNode('m1', 100, 100, { label: 'm1', groupId: 'g1' }),
      boxNode('m2', 200, 120, { label: 'm2', groupId: 'g1' }),
      boxNode('out', 360, 110, { label: 'out' }),
    ],
    edges: [
      { id: 'e1', from: 'm1', to: 'm2' },
      { id: 'e2', from: 'm2', to: 'out' },
    ],
    groups: [
      {
        id: 'g1',
        label: 'Cluster',
        x: 70,
        y: 60,
        expanded: true,
        memberIds: ['m1', 'm2'],
        style: { stroke: '#64748b' },
      },
    ],
    camera3: {
      position: { x: 220, y: -360, z: 300 },
      target: { x: 220, y: 110, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
