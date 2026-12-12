import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** Điền danh sách file đã build vào sw.js để mở được app khi mất mạng ngay từ lần đầu. */
function swAssets(): Plugin {
  return {
    name: 'floaty-sw-assets',
    apply: 'build',
    closeBundle() {
      const dist = 'dist'
      const files = readdirSync(join(dist, 'assets')).map((f) => `./assets/${f}`)
      const sw = join(dist, 'sw.js')
      const hash = createHash('sha1').update(files.join(',')).digest('hex').slice(0, 10)
      const src = readFileSync(sw, 'utf8')
        .replace('const ASSETS = [] /*__ASSETS__*/', `const ASSETS = ${JSON.stringify(files)}`)
        .replace("const CACHE = 'floaty-dev' /*__CACHE__*/", `const CACHE = 'floaty-${hash}'`)
      writeFileSync(sw, src)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), swAssets()],
})
