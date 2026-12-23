const prefix='cartadex:'+self.registration.scope+':'
const version=prefix+'37'
const mediaCache=prefix+'images'
const lookupCache=prefix+'catalog'
const limits=new Map([[mediaCache,400],[lookupCache,800]])
let writes=Promise.resolve()
function remember(bucket,key,response){
 const copy=response.clone()
 writes=writes.then(async()=>{
  const cache=await caches.open(bucket)
  const keys=await cache.keys()
  const excess=keys.length-limits.get(bucket)+1
  if(excess>0)await Promise.all(keys.slice(0,excess).map(k=>cache.delete(k)))
  await cache.put(key,copy)
 }).catch(()=>{})
 return writes
}
async function cachedRequest(req,media){
 const bucket=media?mediaCache:lookupCache
 const cache=await caches.open(bucket).catch(()=>null)
 const hit=await cache?.match(req).catch(()=>null)
 if(hit&&req.cache!=='reload')return hit
 try{
  const res=await fetch(req)
  if(res.ok&&res.headers.get('content-type')?.startsWith(media?'image/':'application/json')){
   await remember(bucket,req,res)
   return res
  }
  if(!media)return res
 }catch{}
 if(media&&cache){
  const other=req.url.endsWith('/high.webp')?req.url.replace(/high\.webp$/,'low.webp'):req.url.replace(/low\.webp$/,'high.webp')
  const fallback=await cache.match(other)
  if(fallback)return fallback
 }
 return Response.error()
}

const files=['index.html','deck-review.js','firebase.js','manifest.webmanifest','poke-assets/mark.svg','poke-assets/favicon.ico','poke-assets/favicon.svg','poke-assets/favicon-16.png','poke-assets/favicon-32.png','poke-assets/favicon-48.png','poke-assets/apple-touch-icon.png','poke-assets/icon-192.png','poke-assets/icon-512.png','poke-assets/maskable-192.png','poke-assets/maskable-512.png','poke-assets/group-collection.svg','poke-assets/group-deck-official.svg','poke-assets/group-deck-informal.svg','poke-assets/banner-cards-480.webp','poke-assets/banner-cards-960.webp']
files.push('poke-assets/energy-grass.svg','poke-assets/energy-fire.svg','poke-assets/energy-water.svg','poke-assets/energy-lightning.svg','poke-assets/energy-psychic.svg','poke-assets/energy-fighting.svg','poke-assets/energy-dark.svg','poke-assets/energy-metal.svg')
const urls=files.map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil(
 caches.open(version).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version&&!limits.has(key))await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 const media=url.origin==='https://assets.tcgdex.net'&&/\/(low|high)\.webp$/.test(url.pathname)
 const lookup=url.origin==='https://api.tcgdex.net'&&/^\/v2\/(es-mx|en)\/sets(?:$|\/)/.test(url.pathname)
 if(media||lookup){
  event.respondWith(cachedRequest(req,media))
  return
 }
 url.search=''
 const key=url.href===self.registration.scope?urls[0]:url.href
 if(!urls.includes(key))return
 event.respondWith(caches.open(version).then(async cache=>(await cache.match(key))||fetch(req)))
})


