const scope=self.registration.scope,key='wave-'+scope+'-',version=key+'netfirst-27f849602df4'
const files=["./apple.png","./catalogo-preview.html","./index.html","./manifest.webmanifest","./mark.svg","./maskable.png","./wave-192.png","./wave-512.png","./assets/Account-vjzCPwNk.js","./assets/Admin-BDzSAAs2.js","./assets/Community-aY3uWCbv.js","./assets/Studio-XRR7BPu1.js","./assets/analysis.worker-yg48l-De.js","./assets/drag-measure-B3XqIwfB.js","./assets/index-B42CGoRI.js","./assets/index-D5rBrtQU.css","./assets/inter-latin-wght-normal-B-_oQOMI.woff2","./assets/layout-fetched-BNxXUTUd.js","./assets/measure-DiSR32U4.js"];
const root=new URL(scope).pathname
const personal=root==='/wave-music/familia/'
const ownPage=url=>url.origin===self.location.origin&&(url.pathname===root||url.pathname===root+'index.html')
const legacy=async()=>personal&&(await caches.keys()).some(n=>n.startsWith(key)&&!n.startsWith(key+'netfirst-')&&!n.startsWith(key+'familia/'))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(version)
 await c.addAll(files.map(f=>new Request(new URL(f,scope),{cache:'reload'})))
 // One-time migration from the old cache-first family edition.
 if(await legacy())await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const n of await caches.keys())if(n.startsWith(key)&&n!==version)await caches.delete(n)
 await self.clients.claim()

})()))
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()})
self.addEventListener('fetch',e=>{
 const r=e.request,url=new URL(r.url)
 if(r.method!=='GET'||!r.url.startsWith(scope)||url.pathname.includes('/api/')||r.destination==='audio')return
 // Never serve personal shell for family pages or other paths.
 if(r.mode==='navigate'){
   if(!ownPage(url))return
   e.respondWith((async()=>{
     try{
       const response=await fetch(r,{cache:'no-store'})
       if(response.status<500)return response
     }catch{}
     return (await caches.open(version)).match(new URL('index.html',scope).href).then(x=>x||Response.error())
   })())
   return
 }
 if(!files.some(f=>new URL(f,scope).href===url.href))return
 e.respondWith(caches.open(version).then(async c=>await c.match(r)||fetch(r)))
})
self.addEventListener('push',e=>{const data=e.data?.json();e.waitUntil(self.registration.showNotification(data?.title||'WAVE Music',{body:data?.body,icon:'./wave-192.png',tag:'wave-radar'}))})
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(new URL('./#radar',scope).href))})
