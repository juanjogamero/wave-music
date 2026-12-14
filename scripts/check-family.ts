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
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']})
try{
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const a=server.address();if(!a||typeof a==='string')throw Error('server')
  const url='http://127.0.0.1:'+a.port+base
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'})
    const errors:string[]=[]
    let youtubeCalls=0, audioCalls=0
    page.on('pageerror',e=>{errors.push(e.message);console.error('Error de navegador:',e.message)})
    await page.addInitScript(()=>sessionStorage.setItem('wave.auth','qa-session-only'))
    await page.route('https://**/*',r=>r.abort())
    await page.routeWebSocket('wss://wave-api.depofibra.es/api/live',ws=>ws.onMessage(()=>{}))
    await page.route('https://www.youtube-nocookie.com/embed/**',r=>{youtubeCalls++;return r.abort()})
    await page.route('https://audio.example.test/qa.wav',r=>{
      audioCalls++
      const wav=Buffer.alloc(44+8000*2*15)
      wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
      wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
      wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
      wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
      return r.fulfill({contentType:'audio/wav',body:wav})
    })
    await page.route('https://wave-api.depofibra.es/api/**',async r=>{
      const u=new URL(r.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'}
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers})
      let data:any={}
      if(u.pathname.endsWith('/state'))data={me:{id:'qa',name:'QA',email:'qa@example.test',role:'admin',code:'qa'},prefs:defaults,likes:[],follows:[],lists:[],friends:[],invites:[],sent:[],inbox:[],outbox:[],plays:[],tracks:[],rooms:[],circles:[],rev:0,available:{audius:true,musicbrainz:false,youtube:true}}
      else if(u.pathname.endsWith('/radar')||u.pathname.endsWith('/sessions'))data=[]
      else if(u.pathname.includes('/stream/'))data={urls:['https://audio.example.test/qa.wav'],status:'playable',source:'Audius'}
      else if(u.pathname.endsWith('/catalog')&&u.searchParams.get('source')==='YouTube'){
        youtubeCalls++
        if(u.searchParams.has('channelId')){
          expect(u.searchParams.get('channelId')).toBe(channel)
          data=u.searchParams.has('pageToken')?{videos:[second]}:{videos:[album],nextPageToken:'nextQA'}
        }else data={videos:[video('aaaaaaaaaaa',artist,'Otro artista',other),video('bbbbbbbbbbb',artist+' instrumental','Otro canal',other),first,video('ccccccccccc','Otra canción','Otro canal',other)]}
      }else if(u.pathname.endsWith('/catalog'))data={tracks:u.searchParams.get('q')==='Audio QA'?[{id:'a'.repeat(32),ref:'audioqa',artistId:'qa',artist:'Grupo QA',title:'Audio QA',source:'Audius',seconds:120,free:true,status:'playable',territory:'Prueba',date:'2026-01-01',year:2026,version:'original',genre:'Pop',link:'https://audius.co/qa'}]:[]}
      return r.fulfill({json:data,headers})
    })
    await page.goto(url+'#search/'+encodeURIComponent('Audio QA'))
    await expect(page.getByRole('heading',{name:'Buscar',exact:true})).toBeVisible()
    await expect(page.getByRole('button',{name:'Audio QA',exact:true})).toBeVisible()
    await expect(page.getByText('Ver también fichas sin audio',{exact:true})).toHaveCount(0)
    await expect(page.locator('iframe,video')).toHaveCount(0)
    expect(youtubeCalls).toBe(0)
    await page.getByRole('button',{name:'Audio QA',exact:true}).click()
    await expect(page.locator('footer.player')).toBeVisible()
    await expect.poll(()=>audioCalls).toBeGreaterThan(0)
    await expect(page.locator('footer.player').getByRole('button',{name:'Pausar',exact:true})).toBeVisible()
    await expect(page.locator('iframe,video')).toHaveCount(0)
    await page.goto(url+'#settings')
    await expect(page.getByRole('heading',{name:'Audio y consumo de datos',exact:true})).toBeVisible()
    await page.getByRole('checkbox',{name:'Ahorro de datos',exact:true}).check()
    await expect(page.getByLabel('Calidad de audio',{exact:true})).toBeDisabled()
    await page.reload()
    await expect(page.getByRole('checkbox',{name:'Ahorro de datos',exact:true})).toBeChecked()
    for(const route of ['audio/Audio%20QA','youtube/Audio%20QA','catalog-review','music-artist/'+channel+'/Grupo%20Prisma%20QA']){
      await page.goto(url+'#'+route)
      await expect(page.getByRole('heading',{name:'Buscar',exact:true})).toBeVisible()
      await expect(page.locator('iframe,video')).toHaveCount(0)
    }
    expect(youtubeCalls).toBe(0)
    expect(errors).toEqual([])
    await page.close()
    console.log('Revisión familiar solo audio: búsqueda, reproductor, ahorro de datos y rutas sin vídeo a '+width+' px')
  }
}finally{await browser.close();server.close()}
