import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const DEFAULT_TWAVER_JS =
  '/Users/macff/Documents/DT/twaver/SDK2D/release/lib/twaver.js'

function resolveTwaverJs(): string {
  return process.env.TWAVER_JS?.trim() || DEFAULT_TWAVER_JS
}

/** Serve local SDK twaver.js at /vendor/twaver.js (throwaway experiment only). */
function serveTwaverJs(): Plugin {
  return {
    name: 'serve-twaver-js',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/vendor/twaver.js') {
          next()
          return
        }
        const file = resolveTwaverJs()
        if (!fs.existsSync(file)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end(`twaver.js not found at ${file}\nSet TWAVER_JS to override.`)
          return
        }
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8')
        res.setHeader('Cache-Control', 'no-cache')
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}

const twaverPath = resolveTwaverJs()
const twaverDir = path.dirname(twaverPath)

const repoRoot = path.resolve(__dirname, '../..')

/** Throwaway perf-grid — isolated from demo/ and src/ imports of Leafer/twaver. */
export default defineConfig({
  plugins: [serveTwaverJs()],
  resolve: {
    // Same as demo/: resolve package to TypeScript sources.
    alias: {
      '@neuravoxel/aitopo': path.resolve(repoRoot, 'src'),
    },
  },
  server: {
    port: 5189,
    open: true,
    fs: {
      allow: [repoRoot, twaverDir],
    },
  },
})
