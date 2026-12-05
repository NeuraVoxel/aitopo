import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

/** Isolated from demo/ and Studio — sources scene3d via package alias. */
export default defineConfig({
  resolve: {
    alias: {
      '@neuravoxel/aitopo-scene3d': path.resolve(root, '../../packages/scene3d/src/index.ts'),
    },
  },
  server: { port: 5190, open: true },
})