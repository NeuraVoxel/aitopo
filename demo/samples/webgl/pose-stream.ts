import type { Network } from '../../../src/network/index.ts'
import { boxNode, emptyWebglDoc, webglSample } from './shared.ts'

function startPoseStream(network: Network): () => void {
  const started = performance.now()
  const timer = setInterval(() => {
    const t = (performance.now() - started) / 1000
    const x = 200 + Math.cos(t) * 80
    const y = 140 + Math.sin(t) * 50
    const yaw = ((t * 40) % 360)
    network.apply({
      ops: [
        {
          op: 'updateNode',
          id: 'mover',
          patch: {
            x,
            y,
            pose: { x, y, z: 8, yaw },
          },
        },
      ],
    })
    network.getWebGLRuntime()?.updatePose('mover', { x, y, z: 8, yaw })
  }, 50)
  return () => clearInterval(timer)
}

export const webglPoseStreamSample = webglSample({
  id: 'webgl-pose-stream',
  title: 'Pose stream',
  description:
    'Moving node via updatePose / SceneSync hot path (tier G). Toggle projection while it runs.',
  onMountNetwork: startPoseStream,
  document: emptyWebglDoc({
    meta: { title: 'WebGL Pose stream', kind: 'custom' },
    nodes: [
      boxNode('pad', 180, 120, { label: 'pad', w: 120, h: 80, d: 12 }),
      boxNode('mover', 200, 140, {
        label: 'ego',
        type: 'vehicle',
        w: 48,
        h: 28,
        d: 18,
      }),
    ],
    camera3: {
      position: { x: 200, y: -400, z: 300 },
      target: { x: 200, y: 140, z: 0 },
      up: { x: 0, y: 0, z: 1 },
      fov: 50,
    },
  }),
})
