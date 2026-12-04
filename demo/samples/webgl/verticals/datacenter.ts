import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

/** Stub vertical — installDc AssetCatalog not shipped yet. */
export const webglDatacenterSample = webglSample({
  id: 'webgl-datacenter',
  title: 'Datacenter (stub)',
  description:
    'Placeholder for installDc (racks/cables). Geometric cabinets only until the vertical pack ships.',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Datacenter stub', kind: 'custom' },
    nodes: [
      boxNode('r1', 80, 80, { type: 'cabinet', label: 'R1', w: 40, h: 60, d: 80 }),
      boxNode('r2', 140, 80, { type: 'cabinet', label: 'R2', w: 40, h: 60, d: 80 }),
      boxNode('r3', 200, 80, { type: 'cabinet', label: 'R3', w: 40, h: 60, d: 80 }),
      boxNode('pdu', 320, 100, { type: 'pdu', label: 'PDU', w: 48, h: 36, d: 36 }),
    ],
    edges: [
      { id: 'c1', from: 'r1', to: 'pdu', kind: 'cable' },
      { id: 'c2', from: 'r2', to: 'pdu', kind: 'cable' },
      { id: 'c3', from: 'r3', to: 'pdu', kind: 'cable' },
    ],
    groups: [
      {
        id: 'row-a',
        label: 'Row A',
        x: 50,
        y: 40,
        expanded: true,
        memberIds: ['r1', 'r2', 'r3'],
      },
    ],
    camera3: {
      position: { x: 200, y: -320, z: 280 },
      target: { x: 180, y: 100, z: 20 },
      up: { x: 0, y: 0, z: 1 },
      fov: 48,
    },
  }),
})
