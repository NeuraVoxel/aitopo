import type { GraphNode } from '../../../../src/protocol/types.ts'
import {
  applyAdasSceneTints,
  createAdasVehicle,
  installAdas,
} from '../../../lib/install-adas.ts'
import type { Network } from '../../../../src/network/index.ts'
import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

function mountAdas(network: Network): () => void {
  const uninstall = installAdas(network)
  applyAdasSceneTints(network)
  return uninstall
}

const vehicles: GraphNode[] = [
  createAdasVehicle({
    id: 'ego',
    x: 120,
    y: 160,
    pose: { x: 120, y: 160, z: 0, yaw: 0 },
  }),
  createAdasVehicle({
    id: 'v1',
    x: 240,
    y: 120,
    pose: { x: 240, y: 120, z: 0, yaw: 25 },
  }),
  createAdasVehicle({
    id: 'v2',
    x: 360,
    y: 180,
    pose: { x: 360, y: 180, z: 0, yaw: -12 },
  }),
].map(v => ({
  ...v,
  w: 48,
  h: 28,
  size3: { w: 48, h: 28, d: 18 },
  label: v.id,
}))

export const webglAdasSample = webglSample({
  id: 'webgl-adas',
  title: 'ADAS · installAdas',
  description:
    'Vertical pack: vehicle/lane Presenters vs plain pads (tier G + kind tint).',
  onMountNetwork: mountAdas,
  document: emptyWebglDoc({
    meta: { title: 'WebGL ADAS', kind: 'custom', domain: 'adas' },
    nodes: [
      ...vehicles,
      boxNode('pad-a', 80, 280, { label: 'pad', w: 64, h: 40 }),
      boxNode('pad-b', 280, 300, { label: 'pad', w: 64, h: 40 }),
    ],
    edges: [
      { id: 'e1', from: 'ego', to: 'v1', kind: 'lane' },
      { id: 'e2', from: 'v1', to: 'v2', kind: 'lane' },
      { id: 'e3', from: 'pad-a', to: 'pad-b' },
    ],
    camera3: {
      position: { x: 240, y: -420, z: 340 },
      target: { x: 240, y: 180, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
