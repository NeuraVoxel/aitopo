import { boxNode, emptyWebglDoc, webglSample } from '../shared.ts'

/** Stub vertical — installRobot not shipped yet. */
export const webglRobotSample = webglSample({
  id: 'webgl-robot',
  title: 'Robot (stub)',
  description:
    'Placeholder for installRobot (robot/waypoints/trajectory). Geometric kinds only for now.',
  document: emptyWebglDoc({
    meta: { title: 'WebGL Robot stub', kind: 'custom' },
    nodes: [
      boxNode('robot', 160, 160, {
        type: 'robot',
        label: 'R',
        w: 40,
        h: 40,
        d: 28,
        yaw: 30,
      }),
      boxNode('wp1', 80, 80, { type: 'waypoint', label: '1', w: 28, h: 28, d: 12 }),
      boxNode('wp2', 280, 100, { type: 'waypoint', label: '2', w: 28, h: 28, d: 12 }),
      boxNode('wp3', 260, 240, { type: 'waypoint', label: '3', w: 28, h: 28, d: 12 }),
      boxNode('obs', 200, 160, { type: 'obstacle', label: 'obs', w: 48, h: 48, d: 40 }),
    ],
    edges: [
      { id: 't1', from: 'wp1', to: 'wp2', kind: 'trajectory' },
      { id: 't2', from: 'wp2', to: 'wp3', kind: 'trajectory' },
    ],
    camera3: {
      position: { x: 180, y: -360, z: 300 },
      target: { x: 180, y: 150, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
