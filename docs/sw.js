const files=["icon-192.png","icon-512.png","manifest.webmanifest","songbook.txt","assets/index-Deen60jI.js","assets/index-B8hWdu1q.css","index.html"],version="accordnik-80043847a99e8f49"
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
  if(key===url('songbook.txt')){
    event.respondWith((async()=>{
      const cache=await caches.open(version)
      try{
        const response=await fetch(key,{cache:'no-store',signal:AbortSignal.timeout(6000)})
        if(response.ok&&(await response.clone().text()).startsWith('{title:')){
          await cache.put(key,response.clone())
          return response
        }
      }catch{}
      return await cache.match(key)||Response.error()
    })())
    return
  }
  if(paths.has(key))event.respondWith(caches.open(version).then(async cache=>(await cache.match(key))||fetch(event.request)))
})
