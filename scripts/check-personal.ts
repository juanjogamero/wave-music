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
    await expect(page.getByRole('link', { name: 'Buscar en Spotify', exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Escuchar en WAVE', exact: true })).toBeVisible()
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
    // Global catalogue fixtures are outside the 45 indexed channels.
    const aid='11111111-1111-4111-8111-111111111111', gid='22222222-2222-4222-8222-222222222222', rid='33333333-3333-4333-8333-333333333333', tid='44444444-4444-4444-8444-444444444444', tid2='55555555-5555-4555-8555-555555555555'
    const credit=[{name:'Artista Global QA',artist:{id:aid,name:'Artista Global QA'}}]
    await page.route('https://musicbrainz.org/ws/2/**',route=>{
      const u=new URL(route.request().url()),path=u.pathname
      const group={id:gid,title:'Álbum Global QA','artist-credit':credit,'primary-type':'Album','first-release-date':'2018-01-01'}
      const recording={id:tid,title:'Canción Global QA','artist-credit':credit,length:180000,releases:[{id:rid,title:group.title,'release-group':group}]}
      let json:any={}
      if(path.endsWith('/recording'))json={count:2,'recording-count':2,recordings:[u.searchParams.get('offset')==='0'?recording:{...recording,id:tid2,title:'Segunda canción QA'}]}
      else if(path.endsWith('/recording/'+tid))json={relations:[{'type-id':'7e41ef12-a124-4324-afdb-fdbae687a89c',url:{resource:'https://www.youtube.com/watch?v=zzzzzzzzzzz'}}]}
      else if(path.endsWith('/recording/'+tid2))json={relations:[]}
      else if(path.endsWith('/artist'))json={count:1,artists:[{id:aid,name:'Artista Global QA'}]}
      else if(path.endsWith('/artist/'+aid))json={relations:[]}
      else if(path.endsWith('/release-group'))json={count:1,'release-group-count':1,'release-groups':[group]}
      else if(path.endsWith('/release'))json={releases:[{id:rid,country:'ES'}]}
      else if(path.endsWith('/release/'+rid))json={title:group.title,media:[{tracks:[{recording,title:recording.title,length:recording.length,'artist-credit':credit}]}]}
      return route.fulfill({json})
    })
    await page.route('https://coverartarchive.org/**', route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=','base64')}))
    await page.goto(url+'#search/Artista%20Global%20QA')
    const open=page.getByRole('region',{name:'Catálogo musical abierto'})
    await expect(open.getByRole('link',{name:'Canción Global QA',exact:true})).toBeVisible({timeout:15000})
    await expect(open.getByRole('img',{name:'Portada de Canción Global QA'})).toHaveAttribute('src','https://coverartarchive.org/release-group/'+gid+'/front-250')
    await open.getByRole('button',{name:'Comprobar audio',exact:true}).click()
    await expect(page.locator('iframe')).toHaveAttribute('src','https://www.youtube-nocookie.com/embed/zzzzzzzzzzz',{timeout:15000})
    await page.getByRole('button',{name:'Cerrar reproductor'}).click()
    await expect(open.getByRole('link',{name:'Buscar audio',exact:true})).toHaveCount(0)
    await open.getByRole('button',{name:'Más resultados del catálogo'}).click()
    await expect(open.getByRole('link',{name:'Segunda canción QA',exact:true})).toBeVisible({timeout:15000})
    await open.locator('.waveOpenRow').filter({hasText:'Segunda canción QA'}).getByRole('button',{name:'Comprobar audio',exact:true}).click()
    await expect(open.getByText('Audio no disponible',{exact:true})).toBeVisible({timeout:15000})
    await page.getByRole('button',{name:'Artistas',exact:true}).click()
    await open.getByRole('button',{name:'Ver ficha',exact:true}).click({timeout:15000})
    await expect(open.getByRole('heading',{name:'Artista Global QA',exact:true})).toBeVisible()
    await open.getByRole('button',{name:'Álbum Global QA',exact:true}).click({timeout:15000})
    await expect(open.getByRole('heading',{name:'Álbum Global QA',exact:true})).toBeVisible()
    await expect(open.getByRole('link',{name:'Canción Global QA',exact:true})).toBeVisible({timeout:15000})
    await expect(open.getByRole('link',{name:'Edición consultada'})).toHaveAttribute('href','https://musicbrainz.org/release/'+rid)
    await open.getByRole('button',{name:'Volver al catálogo'}).click()
    await expect(open.getByRole('heading',{name:'Artista Global QA',exact:true})).toBeVisible()
    await open.getByRole('button',{name:'Todas las grabaciones',exact:true}).click()
    await expect(open.getByRole('link',{name:'Canción Global QA',exact:true})).toBeVisible({timeout:15000})
    await page.getByRole('button',{name:'Álbumes',exact:true}).click()
    await expect(open.getByRole('button',{name:'Álbum Global QA',exact:true})).toBeVisible({timeout:15000})
    await expect.poll(() => page.locator('.content').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThan(3)
    await page.getByRole('link',{name:'Música con audio disponible en WAVE'}).click()
    await expect(page).toHaveURL(/#audio\/Artista%20Global%20QA/)
    await expect(page.getByText(/Audio de Audius y lanzamientos de Archive/)).toBeVisible()
    await expect(page.getByRole('heading',{name:'Buscar',exact:true})).toBeVisible()
    expect(errors).toEqual([])
    await page.close()
    // Fresh browser context: private gateway instead of a browser API key.
    if(process.env.VITE_WAVE_SEARCH_URL){
      const gatewayPage=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'})
      await gatewayPage.route('https://**/*',route=>route.abort())
      const gateway=process.env.VITE_WAVE_SEARCH_URL
      await gatewayPage.route(u=>u.origin+u.pathname===gateway,async route=>{
        expect(route.request().headers().authorization).toBe('Bearer qa-family-code')
        const more=new URL(route.request().url()).searchParams.get('pageToken')==='nextQA'
        await route.fulfill({json:{videos:[{id:more?'eeeeeeeeeee':'ddddddddddd',title:more?'Segunda página VPS QA':'Resultado VPS QA',artist:'Artista QA',channel:'Artista QA',channelId:'UCca7FqUEssNMZueJT8Jn4KA',date:'2026-01-01',music:true,embeddable:true}],nextPageToken:more?'':'nextQA'}})
      })
      await gatewayPage.goto(url+'#search/Artista%20QA')
      await gatewayPage.getByLabel('Código de búsqueda global').fill('qa-family-code')
      await gatewayPage.getByRole('button',{name:'Activar búsqueda',exact:true}).click()
      await gatewayPage.getByRole('button',{name:'Buscar en la API de YouTube',exact:true}).click()
      await expect(gatewayPage.getByText('Resultado VPS QA',{exact:true})).toBeVisible()
      await gatewayPage.getByRole('button',{name:'Más resultados de YouTube API',exact:true}).click()
      await expect(gatewayPage.getByText('Segunda página VPS QA',{exact:true})).toBeVisible()
      await gatewayPage.close()
    }
    console.log('Interfaz personal comprobada a ' + width + ' px')
  }
} finally {
  await browser.close()
  server.close()
}
