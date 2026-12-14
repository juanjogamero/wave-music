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
    const openTrack={id:'30fc05fb-b630-404c-8d63-70ee98ad77db',title:'Tema libre QA',creator:'Artista Libre QA',
      provider:'jamendo',source:'jamendo',category:'music',mature:false,duration:60000,
      license:'by',license_url:'https://creativecommons.org/licenses/by/3.0/',
      foreign_landing_url:'https://www.jamendo.com/track/225617',creator_url:'https://www.jamendo.com/artist/342524/qa',
      url:'https://prod-1.storage.jamendo.com/?trackid=225617&format=mp32'}
    await page.route('https://api.openverse.org/v1/audio/**', route=>{
      const u=new URL(route.request().url())
      if(Number(u.searchParams.get('page_size'))>20)return route.fulfill({status:401,body:''})
      return route.fulfill({json:u.pathname.includes(openTrack.id)?openTrack:{
        results:(u.searchParams.get('q')||u.searchParams.get('creator')||'').includes('Libre QA')?[openTrack]:[],page:1,page_count:1}})
    })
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
    await page.goto(url + '#youtube/JC%20Reyes')
    await expect(page.getByText('Sin audio disponible con estos filtros.',{exact:false})).toBeVisible()
    await expect(page.locator('iframe,.embeddedSong')).toHaveCount(0)
    await expect(page.getByText('Solo ficha QA')).toHaveCount(0)
    await page.getByRole('button', { name: 'Ver fichas externas' }).click()
    await expect(page.getByText('Solo ficha QA')).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: 'Ocultar fichas externas' }).click()
    await expect(page.getByText('Solo ficha QA')).toHaveCount(0)
    await page.goto(url + '#search/yanblock')
    await expect(page.getByText('Sin audio disponible con estos filtros.',{exact:false})).toBeVisible()
    await expect(page.locator('iframe,.embeddedSong')).toHaveCount(0)
    await expect(rows).toHaveCount(0)
    // Synthetic, original 60-second audio proves native playback without an embed.
    const sr=8000, n=60*sr, tone=Buffer.alloc(44+2*n)
    tone.write('RIFF');tone.writeUInt32LE(36+2*n,4);tone.write('WAVEfmt ',8)
    tone.writeUInt32LE(16,16);tone.writeUInt16LE(1,20);tone.writeUInt16LE(1,22)
    tone.writeUInt32LE(sr,24);tone.writeUInt32LE(sr*2,28);tone.writeUInt16LE(2,32);tone.writeUInt16LE(16,34)
    tone.write('data',36);tone.writeUInt32LE(n*2,40)
    for(let i=0;i<n;i++)tone.writeInt16LE(Math.round(600*Math.sin(2*Math.PI*440*i/sr)),44+2*i)
    await page.route('https://prod-1.storage.jamendo.com/**',r=>r.fulfill({body:tone,contentType:'audio/wav'}))
    await page.goto(url + '#search/Artista%20Libre%20QA')
    await expect(rows).toHaveCount(1)
    await expect(rows.getByText('Tema libre QA',{exact:true})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Artistas con canciones disponibles'})).toBeVisible()
    await page.locator('.rowTitle .coverBtn').click()
    await expect(page.locator('.now b')).toHaveText('Tema libre QA')
    await expect(page.locator('.primaryPlay').first()).toHaveAttribute('aria-label','Pausar')
    await expect(page.locator('.progress span').first()).not.toHaveText('0:00',{timeout:10000})
    await expect(page.locator('iframe')).toHaveCount(0)
    await page.locator('.nowDetail').click()
    await expect(page.getByRole('link',{name:'Licencia CC',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Minimizar'}).click()
    await expect.poll(()=>page.locator('.content').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThan(3)
    await page.route('https://archive.org/advancedsearch.php**', (route) =>
      route.fulfill({ status: 403, body: '' }),
    )
    await page.goto(url + '#search/Tema%20QA')
    await expect(page.getByText('Algunos resultados no se han podido cargar. Fuentes afectadas: Archive.')).toBeVisible()
    await expect(rows).toHaveCount(1)
    expect(errors).toEqual([])
    await page.close()
    console.log('Interfaz personal comprobada a ' + width + ' px')
  }
} finally {
  await browser.close()
  server.close()
}
