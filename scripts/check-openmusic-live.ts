import { chromium } from '@playwright/test'
// One openly licensed recording from the public index, no credentials,
// no audio extraction, no downloads or restriction bypass. Probe browser playback.
const browser=await chromium.launch()
try {
  const page=await browser.newPage()
  await page.route('https://wave-audio-test.invalid/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Open audio QA</title>'}))
  await page.goto('https://wave-audio-test.invalid/')
  const result=await page.evaluate(async()=>{
    const r=await fetch('https://api.openverse.org/v1/audio/30fc05fb-b630-404c-8d63-70ee98ad77db/?format=json',{signal:AbortSignal.timeout(15000)})
    if(!r.ok)throw Error('Openverse HTTP '+r.status)
    const track=await r.json()
    if(track.source!=='jamendo'||track.license!=='by'||track.license_url!=='https://creativecommons.org/licenses/by/3.0/'||
      track.foreign_landing_url!=='https://www.jamendo.com/track/225617'||
      track.url!=='https://prod-1.storage.jamendo.com/?trackid=225617&format=mp32')throw Error('No coincide la ficha de control')
    const audio=new Audio(track.url)
    audio.muted=true
    const ready=new Promise<void>((done,fail)=>{
      const timer=setTimeout(()=>fail(Error('Audio no cargado')),20000)
      audio.onloadedmetadata=()=>{clearTimeout(timer);done()}
      audio.onerror=()=>{clearTimeout(timer);fail(Error('Error de audio '+audio.error?.code))}
    })
    await ready
    const duration=audio.duration
    if(!Number.isFinite(duration)||Math.abs(duration-track.duration/1000)>3)throw Error('Duración no coincide')
    await audio.play()
    await new Promise(done=>setTimeout(done,1500))
    const progress=audio.currentTime
    audio.pause()
    if(progress<0.5)throw Error('No avanza el audio')
    audio.removeAttribute('src');audio.load()
    return {duration,progress,title:track.title,license:track.license_url}
  })
  console.log('Audio abierto real comprobado en navegador',JSON.stringify(result))
} finally { await browser.close() }
