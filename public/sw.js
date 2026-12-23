const prefix='cartadex:'+self.registration.scope+':'
const version=prefix+'4'
const files=['index.html','firebase.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
const urls=files.map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil(
 caches.open(version).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 url.search=''
 const key=url.href===self.registration.scope?urls[0]:url.href
 if(!urls.includes(key))return
 event.respondWith(caches.open(version).then(async cache=>(await cache.match(key))||fetch(req)))
})

