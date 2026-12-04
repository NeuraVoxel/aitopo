import path from 'node:path'
import { defineConfig } from 'vite'

const repoRoot = path.resolve(__dirname, '../..')

/** Throwaway 2D/3D mode spike — aliases engine sources; optional three from this package. */
export default defineConfig({
  resolve: {
    alias: [
      // Longer prefix first so `/webgl` is not swallowed by the package root alias.
      {
        find: '@neuravoxel/aitopo/webgl',
        replacement: path.resolve(repoRoot, 'src/render/webgl'),
      },
      {
        find: '@neuravoxel/aitopo',
        replacement: path.resolve(repoRoot, 'src'),
      },
    ],
  },
  server: {
    port: 5190,
    open: true,
    fs: {
      allow: [repoRoot],
    },
  },
})
