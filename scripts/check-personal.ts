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
  for (const width of [390, 768, 1440]) {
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
    await page.goto(url + '#home')
    await expect(page.locator('.waveCatalogHero')).toBeVisible()
    const cards = page.locator('.waveCatalogRail').first().locator('article')
    await expect(cards.first()).toBeVisible()
    const aCard = await cards.nth(0).boundingBox(), bCard = await cards.nth(1).boundingBox()
    expect(aCard && bCard && bCard.x > aCard.x && Math.abs(aCard.y - bCard.y) < 3).toBeTruthy()
    expect(aCard!.width).toBeLessThan(260)
    await page.goto(url + '#search/JC%20Reyes')
    await expect(page.getByRole('heading', { name: 'Buscar' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Buscar en Spotify', exact: true })).toHaveAttribute('href', 'https://open.spotify.com/search/JC%20Reyes')
    await expect(page.getByText('JC REYES FT MYKE TOWERS - SI ME QUIERES', { exact: true })).toBeVisible()
    await expect(page.locator('.waveSongRow').first()).toBeVisible()
    expect((await page.locator('.waveSongCover img').first().boundingBox())!.width).toBeLessThan(60)
    await expect(page.getByRole('button', { name: 'Canciones', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Artistas', exact: true }).click()
    await expect(page.locator('.waveCatalogArtists')).toBeVisible()
    await page.getByRole('button', { name: 'Ver artista JC Reyes', exact: true }).click()
    await expect(page).toHaveURL(/#music-artist\/UCca7FqUEssNMZueJT8Jn4KA/)
    await expect(page.getByRole('heading', { name: 'JC Reyes', exact: true })).toBeVisible()
    await expect(page.locator('.waveArtistHero')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Canciones', exact: true })).toBeVisible()
    await page.getByLabel('Ordenar canciones del artista').selectOption('oldest')
    await expect(page.locator('.waveSongRow').first()).toBeVisible()
    await expect.poll(() => page.locator('.content').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThan(3)
    await page.getByRole('button', { name: 'Volver a buscar' }).click()
    await expect(page.getByRole('heading', { name: 'Buscar' })).toBeVisible()
    await page.getByRole('button', { name: 'Todo', exact: true }).click()
    await page.getByText('Catálogo y conexiones', { exact: true }).click()
    await expect(page.getByRole('button', { name: 'Buscar en la API de YouTube' })).toBeDisabled()
    await page.getByText('Conectar búsqueda global (YouTube Data API)').click()
    await page.getByLabel('Clave de YouTube Data API').fill('qa-fake-key')
    await page.route('https://www.googleapis.com/youtube/v3/search?**', route =>
      route.fulfill({ json: { items: [{ id: { videoId: 'aaaaaaaaaaa' }, snippet: { title: 'Resultado API QA', channelTitle: 'JC Reyes', channelId: 'UCca7FqUEssNMZueJT8Jn4KA', publishedAt: '2026-01-01T00:00:00Z' } }] } }))
    await page.getByRole('button', { name: 'Buscar en la API de YouTube' }).click()
    await expect(page.getByText('Resultado API QA', { exact: true })).toBeVisible()
    await expect(page.getByText(/Consulta completada/)).toBeVisible()
    await page.route('https://www.googleapis.com/youtube/v3/channels?**', route => route.fulfill({ json: { items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUca7FqUEssNMZueJT8Jn4KA' } } }] } }))
    await page.route('https://www.googleapis.com/youtube/v3/playlistItems?**', route => route.fulfill({ json: { items: [{ contentDetails: { videoId: route.request().url().includes('pageToken=') ? 'ccccccccccc' : 'bbbbbbbbbbb' } }], ...(route.request().url().includes('pageToken=') ? {} : { nextPageToken: 'older' }) } }))
    await page.route('https://www.googleapis.com/youtube/v3/videos?**', route => { const older = route.request().url().includes('ccccccccccc'); return route.fulfill({ json: { items: [{ id: older ? 'ccccccccccc' : 'bbbbbbbbbbb', snippet: { title: older ? 'Canción antigua QA' : 'Canción histórica QA', channelTitle: 'JC Reyes', channelId: 'UCca7FqUEssNMZueJT8Jn4KA', categoryId: '10', publishedAt: older ? '2017-01-01T00:00:00Z' : '2019-01-01T00:00:00Z' }, status: { privacyStatus: 'public', embeddable: true } }] } }) })
    await page.getByRole('button', { name: 'Cargar histórico del artista' }).click()
    await expect(page.getByText('Canción histórica QA', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Cargar publicaciones más antiguas' }).click()
    await expect(page.getByText('Canción antigua QA', { exact: true })).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
    await page.locator('.waveSongRow').filter({ hasText: 'JC REYES FT MYKE TOWERS - SI ME QUIERES' }).getByRole('button', { name: 'Reproducir aquí' }).click()
    await expect(page.locator('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/4wQoYtsjGbI')
    await page.getByRole('button', { name: 'Cerrar reproductor' }).click()
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect.poll(() => page.locator('.content').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThan(3)
    expect(errors).toEqual([])
    await page.close()
    console.log('Interfaz personal comprobada a ' + width + ' px')
  }
} finally {
  await browser.close()
  server.close()
}
