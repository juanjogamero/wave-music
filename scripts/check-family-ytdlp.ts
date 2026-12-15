import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { defaults } from '../src/model.ts'
const title='Prueba de audio autorizado WAVE', artist='Artista de control'
const track={id:'a'.repeat(32),ref:'qa',artistId:'1234',source:'Jamendo',title,artist,genre:'Electronic',year:0,date:'',seconds:6,version:'as-listed',status:'detected',free:true,territory:'ES',licenseUrl:'https://creativecommons.org/licenses/by/3.0/',link:'https://www.jamendo.com/track/225617'}
const data={me:{id:'qa',name:'QA',role:'user',email:'qa@example.invalid',code:'qa'},prefs:defaults,available:{audius:false,musicbrainz:false,youtube:false},rev:0,...Object.fromEntries(['circles','likes','follows','lists','friends','invites','sent','inbox','outbox','plays','tracks','rooms'].map(k=>[k,[]]))}
const sr=22050,n=sr*6,wav=Buffer.alloc(44+2*n)
wav.write('RIFF');wav.writeUInt32LE(36+2*n,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(2*sr,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(2*n,40)
for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(1000*Math.sin(i*2*Math.PI*440/sr)),44+2*i)
const browser=await chromium.launch()
try{
 const page=await browser.newPage({serviceWorkers:'block'})
 await page.addInitScript(()=>sessionStorage.setItem('wave.auth','qa-test-token'))
 let searched=false,resolved=false,artistViewed=false
 const origin='http://127.0.0.1:4173'
 await page.routeWebSocket('wss://wave-api.depofibra.es/**',()=>{})
 await page.route('https://wave-api.depofibra.es/**',async route=>{
  const u=new URL(route.request().url()),path=u.pathname
  const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,content-type'}
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers})
  let body:unknown=[]
  if(path==='/api/state')body=data
  else if(path==='/api/v1/search'){searched=true;body={tracks:u.searchParams.get('q')==='Yan Block'?[{...track,title:'Yan Block remix',artist:'Otro artista'},{...track,id:'b'.repeat(32),title:'Blockchain for Kenyan farmers',artist:'Yang'}]:[track],more:false}}
  else if(path==='/api/v1/playback/resolve'){assert.deepEqual(route.request().postDataJSON(),{recordingId:track.id,territory:'ES'});resolved=true;body={urls:[origin+'/wave-music/familia/qa.wav']}}
  else if(path==='/api/v1/artists/Jamendo/1234/tracks'){artistViewed=true;body={tracks:[track]}}
  else if(path==='/api/catalog')body={tracks:[]}
  await route.fulfill({json:body,headers})
 })
 await page.route('**/qa.wav',r=>r.fulfill({contentType:'audio/wav',body:wav}))
 await page.goto(origin+'/wave-music/familia/#search/'+encodeURIComponent(title))
 await page.getByRole('button',{name:'1 Reproducir '+title,exact:true}).click({timeout:20000})
 await page.getByRole('button',{name:'Ⅱ Pausar '+title,exact:true}).waitFor({timeout:15000})
 assert(searched&&resolved)
 await page.getByRole('button',{name:artist,exact:true}).first().click()
 await page.getByRole('heading',{name:artist,exact:true}).waitFor({timeout:15000})
 assert(artistViewed)
 await page.goto(origin+'/wave-music/familia/#search/Yan%20Block')
 await page.getByText('No hay audio disponible de este artista en las fuentes conectadas.',{exact:false}).waitFor({timeout:15000})
 assert.equal(await page.getByRole('button',{name:/Reproducir (Yan Block remix|Blockchain)/}).count(),0)
 console.log('Familia: búsqueda v1, resolución, reproducción sintética y perfil Jamendo verificados')
}finally{await browser.close()}
