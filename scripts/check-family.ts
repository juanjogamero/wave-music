import { chromium, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { once } from 'node:events'
import { defaults } from '../src/model.ts'
const base='/wave-music/familia/'
const types:Record<string,string>={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
const server=createServer(async(req,res)=>{
  const path=new URL(req.url||'/','http://localhost').pathname
  const file=path===base?'index.html':path.slice(base.length)
  if(!path.startsWith(base)||!/^([\w-]+\/)?[\w.-]+$/.test(file)){res.writeHead(404).end();return}
  try{const body=await readFile('dist/'+file);res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(body)}catch{res.writeHead(404).end()}
})
const channel='UC'+'q'.repeat(22), other='UC'+'a'.repeat(22)
const artist='Grupo Prisma QA', topic=artist+' - Topic'
const video=(id:string,title:string,name=topic,channelId=channel)=>({id,title,artist:name,channel:name,channelId,date:'2026-01-01',music:true,embeddable:true})
const first=video('qqqqqqqqqqq','Tema Central')
const album=video('wwwwwwwwwww','Tema del artista')
const second=video('eeeeeeeeeee','Canción antigua')
const browser=await chromium.launch()
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const a=server.address();if(!a||typeof a==='string')throw Error('server')
  const url='http://127.0.0.1:'+a.port+base
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'})
    const errors:string[]=[]
    let youtubeCalls=0
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>sessionStorage.setItem('wave.auth','qa-session-only'))
    await page.route('https://**/*',r=>r.abort())
    await page.routeWebSocket('wss://wave-api.depofibra.es/api/live',ws=>ws.onMessage(()=>{}))
    await page.route('https://www.youtube-nocookie.com/embed/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>QA player</title>'}))
    await page.route('https://wave-api.depofibra.es/api/**',async r=>{
      const u=new URL(r.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'}
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers})
      let data:any={}
      if(u.pathname.endsWith('/state'))data={me:{id:'qa',name:'QA',email:'qa@example.test',role:'admin',code:'qa'},prefs:defaults,likes:[],follows:[],lists:[],friends:[],invites:[],sent:[],inbox:[],outbox:[],plays:[],tracks:[],rooms:[],circles:[],rev:0,available:{audius:true,musicbrainz:false,youtube:true}}
      else if(u.pathname.endsWith('/radar'))data=[]
      else if(u.pathname.endsWith('/catalog')&&u.searchParams.get('source')==='YouTube'){
        youtubeCalls++
        if(u.searchParams.has('channelId')){
          expect(u.searchParams.get('channelId')).toBe(channel)
          data=u.searchParams.has('pageToken')?{videos:[second]}:{videos:[album],nextPageToken:'nextQA'}
        }else data={videos:[video('aaaaaaaaaaa',artist,'Otro artista',other),video('bbbbbbbbbbb',artist+' instrumental','Otro canal',other),first,video('ccccccccccc','Otra canción','Otro canal',other)]}
      }else if(u.pathname.endsWith('/catalog'))data={tracks:u.searchParams.get('q')==='Audio QA'?[{id:'a'.repeat(32),ref:'audioqa',artistId:'qa',artist:'Grupo QA',title:'Audio QA',source:'Audius',seconds:120,free:true,status:'playable',territory:'Prueba',date:'2026-01-01',year:2026,version:'original',genre:'Pop',link:'https://audius.co/qa'}]:[]}
      return r.fulfill({json:data,headers})
    })
    await page.goto(url+'#search/'+encodeURIComponent(artist))
    await expect(page.getByRole('heading',{name:'Buscar',exact:true})).toBeVisible()
    await expect(page.getByRole('button',{name:'Ver artista '+artist,exact:true})).toBeVisible({timeout:15000})
    await expect(page.getByRole('heading',{name:'Escuchar en WAVE',exact:true})).toHaveCount(0)
    await expect(page.getByText('Canciones del catálogo mundial',{exact:true})).toHaveCount(0)
    await expect(page.locator('.waveSongRow').first().getByRole('button',{name:first.title,exact:true})).toBeVisible()
    await expect(page.getByText(artist+' instrumental',{exact:true})).toHaveCount(0)
    await page.getByRole('button',{name:'Ver artista '+artist,exact:true}).click()
    await expect(page.getByRole('heading',{name:artist,exact:true})).toBeVisible()
    await expect(page).toHaveURL(new RegExp('#music-artist/'+channel+'/'))
    await expect(page.locator('.waveSongRow').getByRole('button',{name:album.title,exact:true})).toBeVisible({timeout:15000})
    await page.getByRole('button',{name:'Cargar más canciones',exact:true}).click()
    await expect(page.locator('.waveSongRow').getByRole('button',{name:second.title,exact:true})).toBeVisible()
    await page.locator('.waveSongRow').filter({hasText:album.title}).getByRole('button',{name:'Reproducir aquí',exact:true}).click()
    await expect(page.locator('.waveCatalogPlayer iframe')).toHaveAttribute('src','https://www.youtube-nocookie.com/embed/'+album.id+'?autoplay=1&playsinline=1',{timeout:15000})
    await expect(page.locator('.waveCatalogPlayer iframe')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading',{name:artist,exact:true})).toBeVisible()
    await expect(page.locator('.waveSongRow').getByRole('button',{name:album.title,exact:true})).toBeVisible()
    const previousCalls=youtubeCalls
    await page.goto(url+'#audio/'+encodeURIComponent('Audio QA'))
    await expect(page.getByRole('heading',{name:'Solo audio',exact:true})).toBeVisible()
    await expect(page.getByText('Audio QA',{exact:true}).first()).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(page.getByText('Ver también fichas sin audio',{exact:true})).toHaveCount(0)
    expect(youtubeCalls).toBe(previousCalls)
        expect(errors).toEqual([])
    await page.close()
    console.log('Revisión familiar: búsqueda, artista, paginación y reproductor a '+width+' px')
  }
}finally{await browser.close();server.close()}
