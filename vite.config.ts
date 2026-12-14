import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [
    react(),
    tailwind(),
    {
      name: 'wave-offline',
      apply: 'build',
      closeBundle() {
        const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter(
          (f) => /\.(?:woff2|png|svg|js|html|css|webmanifest)$/.test(f) && f !== 'sw.js',
        )
        const hash = createHash('sha256')
        for (const f of [...files, 'sw.js']) hash.update(readFileSync('dist/' + f))
        writeFileSync(
          'dist/sw.js',
          readFileSync('dist/sw.js', 'utf8')
            .replace('__WAVE_VERSION__', hash.digest('hex').slice(0, 12))
            .replace('/*ASSETS*/[]', JSON.stringify(files.map((f) => './' + f))),
        )
      },
    },
  ],
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
  build: { chunkSizeWarningLimit: 575 },
})
