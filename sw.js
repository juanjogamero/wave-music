const key='wave-'+self.registration.scope+'-',version=key+'04448a49f252'
const files=["./apple.png","./catalogo-preview.html","./index.html","./manifest.webmanifest","./mark.svg","./maskable.png","./wave-192.png","./wave-512.png","./assets/Account-Bj7CVrev.js","./assets/Admin-D_uyqTDw.js","./assets/Community-LjOHFdIF.js","./assets/Studio-BCYWTDz-.js","./assets/analysis.worker-yg48l-De.js","./assets/drag-measure-BA9lHtfK.js","./assets/index-3HUZA2_o.css","./assets/index-BBaMSOga.js","./assets/inter-latin-wght-normal-B-_oQOMI.woff2","./assets/layout-fetched-DgX4K3-g.js","./assets/measure-B2-8iicE.js","./assets/model-6PkYbCGJ.js","./assets/personal-prjr8Df1.js"];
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
