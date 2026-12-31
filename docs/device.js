
'use strict'
// On-device smoke test. No remote requests or changes to the trip.
async function deviceCheck(){
 const previous=localStorageStatus()
 modal('Comprobar dispositivo',`<p>${native?'App de iPhone':portable?'Rumbo · Archivo local':homeScreen?'Rumbo · Pantalla de inicio':'Vista web'} · ${navigator.onLine?'El sistema indica conexión':'Sin conexión según el sistema'}</p>
 <div id="checklist"></div><p>Para confirmar el guardado, marca una parada, cierra la app por completo y vuelve a abrirla en modo avión. Comprueba también que puedes abrir el original de una foto.</p>
 <p>Para probar el GPS, entra en Mapa y pulsa Mi posición. El permiso es opcional.</p>`)
 const list=$('#checklist')
 const check=async(label,test)=>{
  let ok=false
  try{ok=await test()}catch{}
  if(list.isConnected)list.insertAdjacentHTML('beforeend',`<div class="item">${icon(ok?'CircleCheck':'TriangleAlert')}<div>${label}<p>${ok?'Disponible':'Requiere revisión'}</p></div></div>`)
 }
 if(hosted)await check('App y mapas sin conexión',()=>installState.phase==='ready'&&!!navigator.serviceWorker?.controller)
 await check('Lectura de viajes',()=>previous)
 await check('Almacenamiento de imágenes',async()=>Array.isArray(await media('list',trip.id)))
 await check('Almacén de mapas',async()=>Array.isArray(await cacheRecord('areas')))
 await check('Mapa vectorial local',async()=>{
  if(!window.DecompressionStream||!window.maplibregl)return false
  const bytes=await localTile('14-8759-6088')
  return !!bytes&&!!document.createElement('canvas').getContext('webgl2')
 })
 if(trip.flights){
  for(const s of trip.stays)await check(s.name+' · Calles, a pie y en bici',async()=>{
   const c=stayCentre(s),k=regionOf(c)
   if(!k||!hasLocalCentre(c))return false
   const candidates=catalogue(k).filter(p=>distance(c,p)>.35&&distance(c,p)<1.5)
   return candidates.slice(0,30).some(p=>modes.slice(0,2).every(m=>surfaceRoute(c,p,m)?.points.length>2))
  })
  return
 }
 if(portable)return
 const a={lat:41.392,lon:2.165},b={lat:41.404,lon:2.174}
 for(const mode of modes.slice(0,2))await check('Barcelona · '+mode,()=>surfaceRoute(a,b,mode)?.points.length>2)
 const {PC,SR}=RumboData.fgc.stops
 await check('FGC · Conexión posterior',()=>{
  const f=t=>railRoute(PC,SR,'2027-06-09',t)?.rides[0].departure
  return f(540)<f(546)
 })
}
function localStorageStatus(){
 try{
  if(blocked)return false
  if(native)return !window.loadError&&!!db.trips.length
  return JSON.parse(localStorage.getItem(storageKey)).trips.some(t=>t.id===trip.id)
 }catch{return false}
}

