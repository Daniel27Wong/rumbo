const versionKey="rumbo-static-c3dc0f55030a43dc", assets=[["app.js",30617],["atlas.js",3752],["backup.js",9832],["barcelona.jpg",326404],["budapest.jpg",276115],["cities/bcn-places.js",531753],["cities/bcn.js",5148141],["cities/bud-places.js",237706],["cities/bud.js",1074368],["cities/fgc.js",1570570],["cities/lis-places.js",366190],["cities/lis.js",4365989],["cities/prg-places.js",253885],["cities/prg.js",1978485],["cities/rom-places.js",363074],["cities/rom.js",4676593],["cities/towns.js",1454982],["cities/vie-places.js",240266],["cities/vie.js",1794340],["cities/vlc-places.js",150733],["cities/vlc.js",2611900],["cities/xat-places.js",4661],["cities/xat.js",471671],["cover.jpg",797109],["device.js",2560],["directions.js",7839],["explore.js",11235],["flights.js",5838],["fuentes.txt",699],["glass.css",16240],["icon-192.png",5625],["icon-512.png",17821],["icon.png",5296],["icons.js",20999],["index.html",3529],["install.js",4275],["interface.js",9961],["journey.js",11275],["lisboa.jpg",283455],["lucide-LICENSE.txt",3208],["map.js",15050],["memories.css",7993],["model.js",9528],["network.js",3159],["offline.js",6588],["photos.js",15707],["praga.jpg",287997],["roma.jpg",297411],["rumbo.webmanifest",432],["streetmap.js",11086],["streets/manifest.js",5041],["streets/part-0.txt",3773996],["streets/part-1.txt",3655694],["streets/part-10.txt",3702354],["streets/part-11.txt",3770354],["streets/part-12.txt",3771009],["streets/part-13.txt",3540789],["streets/part-14.txt",2254409],["streets/part-2.txt",3626817],["streets/part-3.txt",3756941],["streets/part-4.txt",3655737],["streets/part-5.txt",3644622],["streets/part-6.txt",3386177],["streets/part-7.txt",3760504],["streets/part-8.txt",3771208],["streets/part-9.txt",3527412],["style.css",12166],["travel.css",5503],["valencia.jpg",278312],["vendor/exifr-license.txt",1081],["vendor/exifr.js",45779],["vendor/maplibre-gl.css",69430],["vendor/maplibre-gl.js",937395],["vendor/maplibre-license.txt",5984],["vendor/noto-license.txt",4377],["viena.jpg",278612],["xativa.jpg",299583]]

// The generated worker is scoped to the app. Remote searches, photo blobs,
// identity responses and all user data stay outside this cache.
const urlFor=name=>new URL(name,self.registration.scope).href
const inventory=new Set(assets.map(([name])=>urlFor(name)))
let running
async function report(state,count){
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 for(const w of windows)w.postMessage({rumbo:state,count,total:assets.length,versionKey})
}
async function prepare(){
 const cache=await caches.open(versionKey)
 let present=new Set((await cache.keys()).map(req=>req.url))
 let count=0
 const queue=[]
 for(const [name,size] of assets){
  if(present.has(urlFor(name)))count++
  else queue.push([name,size])
 }
 await report('progress',count)
 let failed=false
 async function download(){
  while(queue.length&&!failed){
   const [name,size]=queue.shift()
   const url=urlFor(name)
   try{
    const result=await fetch(url,{cache:'no-store',redirect:'error'})
    if(result.status!==200||Number(result.headers.get('Content-Length'))!==size&&
     (await result.clone().arrayBuffer()).byteLength!==size)throw Error('Archivo incompleto')
    await cache.put(url,result)
    count++
    if(count%8===0)await report('progress',count)
   }catch{failed=true}
  }
 }
 await Promise.all(Array.from({length:4},download))
 present=new Set((await cache.keys()).map(r=>r.url))
 if(failed||!Array.from(inventory).every(url=>present.has(url))){
  await report('failed',count)
  throw Error('Faltan recursos de Rumbo')
 }
}
function ensureFiles(){
 if(!running)running=prepare().finally(()=>{running=null})
 return running
}
self.addEventListener('install',event=>{
 event.waitUntil(ensureFiles().then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  await self.clients.claim()
  await report('ready',assets.length)
  for(const k of await caches.keys())if(k.startsWith('rumbo-static-')&&k!==versionKey)await caches.delete(k)
 })())
})
self.addEventListener('message',event=>{
 if(event.data!=='verify-rumbo')return
 event.waitUntil(ensureFiles().then(()=>report('ready',assets.length)).catch(()=>report('failed',0)))
})
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const target=new URL(request.url)
 if(target.origin!==self.location.origin)return
 target.search=''
 target.hash=''
 if(target.href===self.registration.scope)target.pathname+='index.html'
 if(!inventory.has(target.href))return
 event.respondWith((async()=>{
  const cached=await (await caches.open(versionKey)).match(target.href)
  if(cached)return cached
  return fetch(request)
 })())
})

