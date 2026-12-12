const url=name=>new URL(name,self.registration.scope).href
const paths=new Set(files.map(url))
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll(files.map(f=>new Request(url(f),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('accordnik-')&&k!==version)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const target=new URL(event.request.url)
  target.search=''
  const key=target.href===url('./')?url('index.html'):target.href
  if(paths.has(key))event.respondWith(caches.open(version).then(async cache=>(await cache.match(key))||fetch(event.request)))
})
