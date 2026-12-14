import { chromium } from '@playwright/test'
// A real cross-origin request, with the same origin and browser transport as Pages.
// The shell is intercepted locally; provider responses are not mocked.
const browser=await chromium.launch()
try{
  const page=await browser.newPage({serviceWorkers:'block'})
  const url='https://juanjogamero.github.io/wave-music/catalog-live-check'
  await page.route(url, route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>WAVE catalog check</title>'}))
  await page.goto(url)
  const result=await page.evaluate(async()=>{
    const wait=()=>new Promise(r=>setTimeout(r,1200))
    async function get(kind:string,query:string|Record<string,string>){
      const endpoint='https://musicbrainz.org/ws/2/'+kind+'?'+new URLSearchParams({...typeof query==='string'?{query}:query,fmt:'json',limit:'5'})
      const options={credentials:'omit' as const,referrerPolicy:'strict-origin-when-cross-origin' as const}
      let res=await fetch(endpoint,{...options,signal:AbortSignal.timeout(15000)})
      if(res.status===503||res.status===429){
        const header=res.headers.get('Retry-After')
        const seconds=Number(header)
        const delay=header&&Number.isFinite(seconds)?seconds*1000:header?Date.parse(header)-Date.now():60000
        const wait=Math.max(60000,Number.isFinite(delay)?delay:60000)
        if(wait>120000)throw Error('MusicBrainz pide esperar antes de volver a consultar: '+res.status)
        await new Promise(r=>setTimeout(r,wait))
        res=await fetch(endpoint,{...options,signal:AbortSignal.timeout(15000)})
      }
      if(!res.ok)throw Error('HTTP '+res.status+' en '+kind)
      return res.json()
    }
    const a=await get('recording','recording:"Get Lucky" AND artist:"Daft Punk"')
    if(!a.recordings?.length)throw Error('La búsqueda de control no devolvió grabaciones')
    await wait()
    const b=await get('recording','recording:"34 amor y mafia"')
    await wait()
    const c=await get('release-group','releasegroup:"Random Access Memories" AND artist:"Daft Punk"')
    if(!c['release-groups']?.length)throw Error('La búsqueda de control no devolvió álbumes')
    const artist=a.recordings[0]['artist-credit']?.[0]?.artist?.id
    if(!artist)throw Error('Falta la identidad del artista de control')
    await wait()
    const d=await get('recording',{artist,inc:'artist-credits+releases+isrcs'})
    if(!d.recordings?.length||!d['recording-count'])throw Error('No hay grabaciones del artista')
    return {artistRecordings:d['recording-count'],control:a.count,example:b.recordings?.map((x:any)=>({title:x.title,artist:x['artist-credit']?.map((z:any)=>z.name).join(' ')})),albums:c.count}
  })
  console.log('Consulta real MusicBrainz desde origen WAVE:',JSON.stringify(result))
}finally{await browser.close()}
