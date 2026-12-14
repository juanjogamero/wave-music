import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import type { Page } from '@playwright/test'
test.describe.configure({ mode: 'serial' })
const headers = (token: string) => ({ Authorization: 'Bearer ' + token })
let tokens: string[] = []
const dataset = () => JSON.parse(readFileSync('.cache/testing.json', 'utf8'))
function wave() {
  const sr = 22050,
    n = 6 * sr,
    b = Buffer.alloc(44 + 2 * n)
  b.write('RIFF')
  b.writeUInt32LE(36 + 2 * n, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(sr, 24)
  b.writeUInt32LE(2 * sr, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(2 * n, 40)
  for (let i = 0; i < n; i++)
    b.writeInt16LE(Math.round(1800 * Math.sin((i * 2 * Math.PI * 440) / sr)), 44 + i * 2)
  return b
}
async function session(page: Page, i: number) {
  await page.addInitScript((t) => sessionStorage.setItem('wave.auth', t), tokens[i])
}
test('alta inicial en navegador, sesión y límites de anchura', async ({ page }) => {
  const u = dataset().users[0]
  await page.goto('/')
  await page.getByText('Tengo una invitación').click()
  for (const k of ['name', 'email', 'password', 'token'])
    await page.locator('[name=' + k + ']').fill(u[k])
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.locator('.avatar').first()).toBeVisible()
  tokens = [await page.evaluate(() => sessionStorage.getItem('wave.auth')!)]
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(axe.violations.map((v) => v.id)).toEqual([])
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    expect(
      await page.evaluate(
        () =>
          document.body.scrollWidth <= innerWidth &&
          document.querySelector('.content')!.scrollWidth <=
            document.querySelector('.content')!.clientWidth + 1,
      ),
    ).toBe(true)
    expect(await page.locator('.bottom').isVisible()).toBe(width <= 760)
  }
})
test('diez cuentas concurrentes, privacidad y permisos HTTP', async ({ request }) => {
  for (const u of dataset().users.slice(1)) {
    const res = await request.post('/api/auth/register', { data: u })
    expect(res.status()).toBe(200)
    tokens.push((await res.json()).token)
  }
  const t = performance.now()
  const rows = await Promise.all(
    tokens.map(async (token) => (await request.get('/api/state', { headers: headers(token) })).json()),
  )
  console.log('10 estados simultáneos (ms)', Math.round(performance.now() - t))
  expect(new Set(rows.map((r) => r.me.id)).size).toBe(10)
  expect((await request.get('/api/admin')).status()).toBe(401)
  expect((await request.get('/api/admin', { headers: headers(tokens[2]) })).status()).toBe(403)
  expect((await request.get('/api/studio', { headers: headers(tokens[2]) })).status()).toBe(403)
  expect((await request.get('/api/studio', { headers: headers(tokens[1]) })).status()).toBe(200)
  expect((await request.get('/api/admin', { headers: headers(tokens[0]) })).status()).toBe(200)
  expect((await request.get('/api/catalog', { headers: headers(tokens[2]) })).status()).toBe(409)
})
test('API v1 privada, capacidades, validación y letras sin permiso', async ({ request }) => {
  expect((await request.get('/api/v1/capabilities')).status()).toBe(401)
  const h=headers(tokens[2])
  const cap=await request.get('/api/v1/capabilities',{headers:h})
  expect(cap.ok()).toBe(true)
  expect((await cap.json()).catalogValidated).toBe(false)
  expect((await request.get('/api/v1/search?q=a',{headers:h})).status()).toBe(400)
  const lyrics=await request.get('/api/v1/recordings/'+'a'.repeat(32)+'/lyrics',{headers:h})
  expect(lyrics.ok()).toBe(true)
  expect(await lyrics.json()).toEqual({status:'unavailable'})
  expect((await request.get('/api/v1/recordings/'+'f'.repeat(32),{headers:h})).status()).toBe(404)
  expect((await request.post('/api/v1/playback/resolve',{headers:h,data:{recordingId:'a'.repeat(32),territory:'US'}})).status()).toBe(400)
})
test('lista persistente y favoritos privados', async ({ page, request }) => {
  await session(page, 2)
  const res = await request.post('/api/action/like', {
    headers: headers(tokens[2]),
    data: { id: 'a'.repeat(32), on: true },
  })
  expect(res.ok()).toBeTruthy()
  await page.goto('/#library')
  await page.getByRole('button', { name: 'Crear', exact: true }).click()
  await page.locator('dialog input[name=name]').fill('Rutina')
  await page.getByText('Guardar playlist').click()
  await expect(page.locator('h1')).toHaveText('Rutina')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Rutina')
  const other = await (await request.get('/api/state', { headers: headers(tokens[3]) })).json()
  expect(other.lists).toHaveLength(0)
  expect(other.likes).toHaveLength(0)
})
test('PWA registra y guarda solo la interfaz, inicio sin red', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const manifest = await page.evaluate(async () => {
    const r = await fetch('manifest.webmanifest')
    return r.json()
  })
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.some((i: any) => i.purpose === 'maskable')).toBe(true)
  const urls = await page.evaluate(async () => {
    const names = await caches.keys()
    return (await (await caches.open(names[0])).keys()).map((r) => r.url)
  })
  expect(urls.some((x) => x.endsWith('/index.html'))).toBeTruthy()
  expect(urls.some((x) => x.includes('/api/'))).toBe(false)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Tengo una invitación')).toBeVisible()
})
test('Studio analiza audio sintético local', async ({ page }) => {
  await session(page, 1)
  await page.goto('/#studio')
  await page.getByRole('checkbox').check()
  await page
    .getByLabel('Pista A')
    .setInputFiles({ name: 'tono.wav', mimeType: 'audio/wav', buffer: wave() })
  await expect(page.getByText('Guardar pista y cues')).toBeVisible()
  await page.getByText('Guardar pista y cues').click()
  await expect(page.getByText('Exportar sesión JSON')).toBeVisible()
})
test('transporte local, error recuperable, cola, navegación y 100 cambios sintéticos', async ({
  page,
}) => {
  test.setTimeout(120000)
  const { tracks } = dataset()
  await session(page, 2)
  await page.route('**/api/state', async (r) => {
    const res = await r.fetch(),
      data = await res.json()
    data.available.audius = true
    await r.fulfill({ json: data })
  })
  await page.route('**/api/catalog*', (r) => r.fulfill({ json: { tracks } }))
  let reads = 0
  await page.route('**/api/v1/playback/resolve', (r) => {
    reads++
    return r.fulfill({
      json: { urls: reads === 1 ? ['/no-audio.wav', '/qa-tone.wav'] : ['/qa-tone.wav'] },
    })
  })
  await page.route('**/qa-tone.wav', (r) => r.fulfill({ body: wave(), contentType: 'audio/wav' }))
  await page.route('**/no-audio.wav', (r) => r.fulfill({ status: 404 }))
  await page.goto('/#explore')
  await page.locator('.rowIndex').first().click({ timeout: 8000 })
  await expect(page.locator('.progress span').first()).toHaveText('0:01')
  await page.locator('.side a[href="#likes"]').click()
  await expect(page.locator('.progress span').first()).toHaveText('0:02')
  const next = page.getByRole('button', { name: 'Siguiente', exact: true })
  for (let i = 0; i < 100; i++) {
    await next.click()
    await expect(page.locator('.now b')).toHaveText(i % 2 ? 'Señal 1' : 'Señal 2')
    await expect(page.locator('.primaryPlay')).toHaveAttribute('aria-label', 'Pausar')
  }
  expect(reads).toBe(101)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.nowDetail').click()
  await expect(page.getByLabel('Reproduciendo ahora')).toBeVisible()
  await page.route('**/api/v1/recordings/*/lyrics', r=>r.fulfill({json:{
    status:'available', language:'es', attribution:'QA', rights:'Texto original de prueba',
    lines:[{at:0,text:'Inicio de prueba'},{at:2,text:'Segunda línea de prueba'}]
  }}))
  await page.getByLabel('Reproduciendo ahora').getByRole('button',{name:'Letras y karaoke'}).click()
  const dialog=page.getByRole('dialog',{name:'WAVE Lyrics · Karaoke'})
  await expect(dialog.getByText('Segunda línea de prueba')).toBeVisible()
  await dialog.getByRole('button',{name:'Pausar música'}).click()
  await dialog.getByRole('button',{name:'Segunda línea de prueba'}).click()
  await expect(dialog.getByRole('button',{name:'Segunda línea de prueba'})).toHaveAttribute('aria-current','true')
  await dialog.getByRole('button',{name:'Pantalla completa'}).click()
  await expect(dialog).toHaveClass('lyricsWide')
  await dialog.getByRole('button',{name:'Cerrar'}).click()
})
test('dos navegadores reciben peticiones y votos por WebSocket', async ({ browser, request }) => {
  const one = await browser.newPage(),
    two = await browser.newPage()
  try {
    await session(one, 3)
    await session(two, 4)
    const res = await request.post('/api/action/room', {
      headers: headers(tokens[3]),
      data: { name: 'Encuentro', genres: [], cap: 2 },
    })
    const { id } = await res.json()
    await one.goto('/#party')
    await two.goto('/#join/' + id)
    await expect(one.getByText('Anfitrión', { exact: false })).toBeVisible()
    await expect(two.getByText('Participante', { exact: false })).toBeVisible()
    const r = await request.post('/api/action/party', {
      headers: headers(tokens[4]),
      data: { op: 'add', room: id, track: 'a'.repeat(32) },
    })
    expect(r.ok()).toBe(true)
    await expect(one.locator('.songSm b')).toHaveText('Señal 1')
    await one.getByRole('button', { name: 'Votar' }).click()
    await expect(two.locator('.songSm span')).toHaveText('1')
  } finally {
    await one.close()
    await two.close()
  }
})
