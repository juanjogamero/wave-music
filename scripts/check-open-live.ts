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
    async function get(kind:string,query:string){
      const res=await fetch('https://musicbrainz.org/ws/2/'+kind+'?'+new URLSearchParams({query,fmt:'json',limit:'5'}),{credentials:'omit',signal:AbortSignal.timeout(15000)})
      if(!res.ok)throw Error('HTTP '+res.status)
      return res.json()
    }
    const a=await get('recording','recording:"Get Lucky" AND artist:"Daft Punk"')
    if(!a.recordings?.length)throw Error('La búsqueda de control no devolvió grabaciones')
    await wait()
    const b=await get('recording','recording:"34 amor y mafia"')
    await wait()
    const c=await get('release-group','releasegroup:"Random Access Memories" AND artist:"Daft Punk"')
    if(!c['release-groups']?.length)throw Error('La búsqueda de control no devolvió álbumes')
    return {control:a.count,example:b.recordings?.map((x:any)=>({title:x.title,artist:x['artist-credit']?.map((z:any)=>z.name).join(' ')})),albums:c.count}
  })
  console.log('Consulta real MusicBrainz desde origen WAVE:',JSON.stringify(result))
}finally{await browser.close()}
