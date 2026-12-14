import { chromium, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
const scope='/wave-music/'
const oldWorker=`const key='wave-'+self.registration.scope+'-'
self.addEventListener('install',e=>e.waitUntil(caches.open(key+'legacy').then(c=>c.addAll(['./index.html']))))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(caches.open(key+'legacy').then(c=>c.match('./index.html')))})`
const newWorker=(await readFile('public/sw.js','utf8')).replace('__WAVE_VERSION__','qa').replace('/*ASSETS*/[]','["./index.html"]')
let fresh=false
const server=createServer((req,res)=>{
 const path=new URL(req.url||'/','http://localhost').pathname
 res.setHeader('Cache-Control','no-store')
 if(path===scope+'sw.js'){res.setHeader('Content-Type','text/javascript');res.end(fresh?newWorker:oldWorker);return}
 if(path===scope+'review-version.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({version:fresh?'new':'old'}));return}
 res.setHeader('Content-Type','text/html')
 res.end('<!doctype html><body>'+ (path.startsWith(scope+'familia/')?'Family':fresh?'New version':'Old version')+'</body>')
})
const browser=await chromium.launch()
try{
 server.listen(0,'127.0.0.1');await once(server,'listening')
 const a=server.address();if(!a||typeof a==='string')throw Error('server')
 const url='http://127.0.0.1:'+a.port+scope
 const context=await browser.newContext({serviceWorkers:'allow'})
 const page=await context.newPage()
 await page.goto(url)
 await page.evaluate(async()=>{
  localStorage.setItem('wave.personal.1','library-preserved')
  await navigator.serviceWorker.register('./sw.js')
  await navigator.serviceWorker.ready
 })
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
 await page.reload()
 await expect(page.locator('body')).toHaveText('Old version')
 fresh=true
 await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r!.update()})
 await expect.poll(()=>page.evaluate(async()=> (await caches.keys()).some(n=>n.includes('netfirst-qa')) && !(await caches.keys()).some(n=>n.endsWith('-legacy')))).toBe(true)
 await page.reload()
 await expect(page.locator('body')).toHaveText('New version')
 expect(await page.evaluate(()=>localStorage.getItem('wave.personal.1'))).toBe('library-preserved')
 expect(await page.evaluate(async()=>await (await fetch('./review-version.json',{cache:'no-store'})).json())).toEqual({version:'new'})
 const family=await context.newPage();await family.goto(url+'familia/')
 await expect(family.locator('body')).toHaveText('Family')
 await family.close()
 await context.setOffline(true)
 await page.reload()
 await expect(page.locator('body')).toHaveText('New version')
 console.log('Migración de caché, biblioteca, familia y fallback offline comprobados')
}finally{await browser.close();server.close()}
