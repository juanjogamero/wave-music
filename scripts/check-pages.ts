import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.BASE_PATH || '/wave-music/'
const html = readFileSync('dist/index.html', 'utf8')
const urls = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), (x) => x[1])
assert(urls.length >= 5)
for (const url of urls) {
  assert.ok(url.startsWith(base), url)
  assert.ok(existsSync('dist/' + url.slice(base.length)), url)
}
const m = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'))
assert.equal(m.scope, './')
assert.equal(m.start_url, './')
for (const i of m.icons) assert.ok(existsSync('dist/' + i.src))
assert.ok(!readFileSync('dist/sw.js', 'utf8').includes('__WAVE_VERSION__'))
console.log('Base y recursos PWA correctos', base)
