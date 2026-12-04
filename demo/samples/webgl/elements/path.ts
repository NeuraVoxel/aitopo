import { emptyWebglDoc, webglSample } from '../shared.ts'

/** Path 3D draw is deferred in WebGLRenderer v1 — reserved with clear copy. */
export const webglPathSample = webglSample({
  id: 'webgl-path',
  title: 'Path (deferred)',
  description:
    'Path / ShapeNode 3D draw is not in WebGLRuntime v1 (tier G gap). Reserved until extruded ribbons ship.',
  reserved: true,
  document: emptyWebglDoc({
    meta: { title: 'WebGL Path deferred', kind: 'custom' },
    nodes: [],
  }),
})
