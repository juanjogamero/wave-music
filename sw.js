const key='wave-'+self.registration.scope+'-',version=key+'1a3499cc1b38'
const files=["./apple.png","./index.html","./manifest.webmanifest","./mark.svg","./maskable.png","./wave-192.png","./wave-512.png","./assets/Account-RJG1BaDV.js","./assets/Admin-CdhHmYFq.js","./assets/Community-MHwB2gJf.js","./assets/Studio-mdC0uYgC.js","./assets/analysis.worker-yg48l-De.js","./assets/drag-measure-BWS8zDed.js","./assets/index-BhnnqTwc.js","./assets/index-ftWKC_uI.css","./assets/inter-latin-wght-normal-B-_oQOMI.woff2","./assets/layout-fetched-CNvoAqgq.js","./assets/measure-DP2A1wB0.js","./assets/model-6PkYbCGJ.js","./assets/personal-C3iWcjgc.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith(key)&&n!==version)await caches.delete(n);await self.clients.claim()})()))
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()})
self.addEventListener('fetch',e=>{
 const r=e.request,url=new URL(r.url)
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope)||url.pathname.includes('/api/')||r.destination==='audio')return
 const item=r.mode==='navigate'?'./index.html':r
 e.respondWith(caches.open(version).then(async c=>await c.match(item)||fetch(r)))
})
self.addEventListener('push',e=>{const data=e.data?.json();e.waitUntil(self.registration.showNotification(data?.title||'WAVE Music',{body:data?.body,icon:'./wave-192.png',tag:'wave-radar'}))})
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(new URL('./#radar',self.registration.scope).href))})
