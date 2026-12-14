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
    await page.goto(url + '#explore')
    await page.getByRole('button', { name: 'JC Reyes', exact: true }).click()
    await expect(
      page
        .locator('.videoGrid button')
        .filter({ has: page.locator('small', { hasText: /^JC REYES ·/ }) }),
    ).toHaveCount(15)
    await page.getByRole('button', { name: /JAQUE MATE/ }).click()
    const frame = page.locator('dialog iframe')
    await expect(frame).toHaveAttribute(
      'src',
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/IsaBrMthhLI\?/,
    )
    expect((await frame.boundingBox())!.width).toBeGreaterThanOrEqual(200)
    expect((await frame.boundingBox())!.height).toBeGreaterThanOrEqual(200)
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(frame).toHaveCount(0)
    expect(errors).toEqual([])
    await page.close()
    console.log('Interfaz personal comprobada a ' + width + ' px')
  }
} finally {
  await browser.close()
  server.close()
}
