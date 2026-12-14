import { chromium, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { once } from 'node:events'
const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}
const server = createServer(async (req, res) => {
  const path = new URL(req.url || '/', 'http://localhost').pathname
  const file = path === '/wave-music/' ? 'index.html' : path.slice('/wave-music/'.length)
  if (!path.startsWith('/wave-music/') || !/^([\w-]+\/)?[\w.-]+$/.test(file)) {
    res.writeHead(404).end()
    return
  }
  try {
    let b = await readFile('dist/' + file)
    // El índice de prueba mantiene el conjunto fijo de la versión y un reloj vigente.
    if (file === 'youtube.json')
      b = Buffer.from(JSON.stringify({ ...JSON.parse(b.toString()), updated: Date.now() / 1000 }))
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(b)
  } catch {
    res.writeHead(404).end()
  }
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const a = server.address()
  if (!a || typeof a === 'string') throw Error()
  const url = 'http://127.0.0.1:' + a.port + '/wave-music/'
  for (const width of [320, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: 'block' })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('https://**/*', (route) => route.abort())
    await page.goto(url + '#settings')
    const toggle = page.getByRole('switch', { name: 'Reproducción automática', exact: true })
    await expect(toggle).toBeChecked()
    await toggle.click()
    await page.reload()
    await expect(toggle).not.toBeChecked()
    await page.getByLabel('Buscar ajustes del dispositivo').fill('contraste')
    await expect(page.getByRole('switch')).toHaveCount(1)
    for (const route of ['settings', 'explore', 'library', 'home']) {
      await page.goto(url + '#' + route)
      await expect(page.locator('.content h1, .content .chips').first()).toBeVisible()
      await expect
        .poll(() => page.locator('.content').evaluate((e) => e.scrollWidth - e.clientWidth))
        .toBeLessThan(3)
    }
    await page.goto(url + '#explore')
    const sample = {
      id: 'QA',
      title: 'Tema QA',
      duration: 180,
      access: { stream: true },
      is_stream_gated: false,
      user: { name: 'Artista QA', id: 'qa' },
      permalink: '/qa',
    }
    await page.route('https://api.audius.co/**', (route) =>
      route.fulfill({
        json: {
          data: route.request().url().includes('search/full')
            ? { tracks: [sample] }
            : [sample, { ...sample, id: 'RM', title: 'Tema QA (Remix)' }],
        },
      }),
    )
    await page.route('https://archive.org/advancedsearch.php**', (route) =>
      route.fulfill({ json: { response: { docs: [{ identifier: 'qa' }] } } }),
    )
    await page.route('https://archive.org/metadata/qa', (route) =>
      route.fulfill({
        json: {
          metadata: {
            identifier: 'qa',
            creator: 'Artista QA',
            collection: ['netlabels'],
            licenseurl: 'https://creativecommons.org/licenses/by/4.0/',
          },
          files: [{ title: 'Otra pista', name: 'qa.mp3', length: '2:45' }],
        },
      }),
    )
    await page.goto(url + '#search/Artista%20QA')
    const rows = page.locator('.content .rowTitle')
    await expect(rows).toHaveCount(2)
    await expect(page.locator('iframe,.videoGrid')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^(YouTube|Comercial|Audius|Archivo)$/ })).toHaveCount(
      0,
    )
    await page.getByRole('button', { name: 'Incluir versiones y remixes' }).click()
    await expect(rows).toHaveCount(3)
    await expect(rows.filter({ hasText: 'Remix' })).toHaveCount(1)
    await page.route('https://itunes.apple.com/**', (r) =>
      r.fulfill({
        json: {
          results: [
            {
              trackId: 1,
              trackName: 'Solo ficha QA',
              artistName: 'JC Reyes',
              artistId: 100,
              artistViewUrl: 'https://music.apple.com/es/artist/qa/100',
              trackViewUrl: 'https://music.apple.com/es/',
            },
          ],
        },
      }),
    )
    await page.route('https://audiomack.com/embed/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<html><body>Reproductor de prueba</body></html>' }),
    )
    await page.goto(url + '#youtube/JC%20Reyes')
    const open = page.getByRole('button', { name: /Abrir reproductor de JAQUEMATE/ })
    await expect(open).toBeVisible()
    await expect(page.locator('iframe,.videoGrid')).toHaveCount(0)
    await open.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.locator('iframe')).toHaveAttribute('src',
      'https://audiomack.com/embed/theyounggypsy/song/jaquemate-9605370')
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(page.getByText('Solo ficha QA')).toHaveCount(0)
    await page.getByRole('button', { name: 'Ver fichas externas' }).click()
    await expect(page.getByText('Solo ficha QA')).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: 'Ocultar fichas externas' }).click()
    await expect(page.getByText('Solo ficha QA')).toHaveCount(0)
    await page.goto(url + '#search/yanblock')
    await expect(page.getByRole('button', { name: /Abrir reproductor de YEYE/ })).toBeVisible()
    const embedded=page.locator('.embeddedSong')
    await expect(embedded).toHaveCount(7)
    await expect(page.getByText('Artistas · fichas externas', {exact:true})).toHaveCount(0)
    // Measure the actual row geometry: visibility alone missed the original vertical-text bug.
    const metrics=await embedded.evaluateAll(rows=>rows.map(row=>{
      const r=row.getBoundingClientRect(), parent=row.parentElement!.getBoundingClientRect()
      const info=row.querySelector('.embeddedInfo')!.getBoundingClientRect()
      const title=row.querySelector('.embeddedInfo b')!, artist=row.querySelector('.embeddedInfo small')!
      const time=row.querySelector('.embeddedDuration')!.getBoundingClientRect()
      const play=row.querySelector('.embeddedPlay')!.getBoundingClientRect()
      return {row:r.width,parent:parent.width,height:r.height,info:info.width,
        titleHeight:title.getBoundingClientRect().height,artistHeight:artist.getBoundingClientRect().height,
        titleWhite:getComputedStyle(title).whiteSpace,artistWhite:getComputedStyle(artist).whiteSpace,
        ordered:info.right<=time.left+1&&time.right<=play.left+1&&play.right<=r.right+1}
    }))
    for (const m of metrics) {
      expect(m.row).toBeGreaterThanOrEqual(m.parent-2)
      expect(m.height).toBeLessThan(80)
      expect(m.info).toBeGreaterThan(70)
      expect(m.titleHeight).toBeLessThan(25)
      expect(m.artistHeight).toBeLessThan(23)
      expect(m.titleWhite).toBe('nowrap')
      expect(m.artistWhite).toBe('nowrap')
      expect(m.ordered).toBe(true)
    }
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(rows).toHaveCount(0)
    await expect
      .poll(() => page.locator('.content').evaluate((e) => e.scrollWidth - e.clientWidth))
      .toBeLessThan(3)
    await page.route('https://archive.org/advancedsearch.php**', (route) =>
      route.fulfill({ status: 403, body: '' }),
    )
    await page.goto(url + '#search/Tema%20QA')
    await expect(page.getByText('Algunos resultados no se han podido cargar.')).toBeVisible()
    await expect(rows).toHaveCount(1)
    expect(errors).toEqual([])
    await page.close()
    console.log('Interfaz personal comprobada a ' + width + ' px')
  }
} finally {
  await browser.close()
  server.close()
}
