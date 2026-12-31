
'use strict'
let tileDB,activeDownload,downloadRecords={}
function openDownloads(){
 if(!tileDB)tileDB=new Promise((resolve,reject)=>{
  const req=indexedDB.open('rumbo.maps',1)
  req.onupgradeneeded=()=>{req.result.createObjectStore('tiles');req.result.createObjectStore('areas')}
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 return tileDB
}
async function cacheRecord(table,key,value){
 const db=await openDownloads()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(table,value?'readwrite':'readonly')
  const store=tx.objectStore(table)
  const req=value?store.put(value,key):key?store.get(key):store.getAll()
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
function downloadKeys(c){
 const keys=[]
 for(const z of [14,13,12,11,10,9,8,7,5,4,3,2]){
  const n=2**z
  const x=(180+c.lon)/360*n,y=(1-Math.asinh(Math.tan(Math.max(-85,Math.min(85,c.lat))*Math.PI/180))/Math.PI)/2*n
  const r=z===14?1:z>=11?.68:.49
  for(let a=Math.floor(x-r);a<=Math.floor(x+r);a++)for(let b=Math.floor(y-r);b<=Math.floor(y+r);b++){
   if(b>=0&&b<n)keys.push([z,(a+n)%n,b].join('-'))
  }
 }
 return keys
}
const areaKey=(s,c)=>[trip.id,s.id,c.lat.toFixed(5),c.lon.toFixed(5)].join('/')
function hasLocalCentre(c){
 const n=2**14,x=Math.floor((c.lon+180)*n/360),y=Math.floor((1-Math.asinh(Math.tan(c.lat*Math.PI/180))/Math.PI)*n/2)
 return streetKeys.has('14-'+x+'-'+y)
}
function statusText(record,c){
 if(!record)return hasLocalCentre(c)?'Calles del centro incluidas · Puedes ampliar la zona':'Mapa de la zona pendiente'
 return `${record.complete?'Mapa listo':'Mapa parcial'} · ${record.count}/${record.total} teselas · ${(record.bytes/1e6).toFixed(1)} MB locales`
}
function offlinePanel(){
 return `<h3>Mapas guardados</h3><p>Descarga una zona de unas nueve teselas de máximo detalle alrededor del centro, con vistas generales. La extensión depende de la latitud. Cada descarga se inicia por separado.</p>
 ${trip.stays.map(s=>{
  const c=stayCentre(s)
  const k=regionOf(c)
  const record=c&&downloadRecords[areaKey(s,c)]
  const coverage=k==='bcn'&&RumboData.fgc.days[s.start.replaceAll('-','')]&&RumboData.fgc.days[s.end.replaceAll('-','')]
  return `<article class="areaRow"><strong>${esc(s.name)} · ${span(s,true)}</strong>
  <p>${k?'Centro incluido · A pie y en bici · Baños confirmados':'Red de rutas y baños sin cobertura local'}</p>
  <p>${coverage?'FGC · Barcelona–Vallès, 13 estaciones':'Sin horarios locales para toda la estancia'}</p>
  ${c?`<p id="area-${s.id}">${statusText(record,c)}</p>${btn('offlineSave','Download',record?.complete?'Comprobar mapa':'Descargar mapa',s.id,'outline')}`:'<p>Busca la ciudad en Editar destino o guarda un punto para situarla.</p>'}</article>`
 }).join('')}
 <p>Las zonas adicionales incluyen cartografía. Consulta la cobertura de rutas junto a cada destino. Fuente © OpenStreetMap · OpenFreeMap · OpenMapTiles.</p>
 <div id="downloadStatus" role="status"></div>${btn('offlineCancel','X','Cancelar descarga','','link')}`
}
function updateDownloads(){
 const summary=$('#downloadSummary')
 if(summary){
  const rows=trip.stays.map(s=>{const c=stayCentre(s);return c&&downloadRecords[areaKey(s,c)]})
  if(trip.flights&&trip.stays.every(s=>{const c=stayCentre(s);return c&&hasLocalCentre(c)}))summary.textContent='Itinerario y calles de los '+rows.length+' centros disponibles en este dispositivo.'
  if(hosted&&installState.phase!=='ready')summary.textContent='Queda pendiente comprobar la descarga de la app y los mapas.'
  else if(rows.some(Boolean))summary.textContent=`Mapas descargados · ${rows.filter(r=>r?.complete).length} de ${rows.length} destinos. Ver cobertura.`
 }
 if(!$('#downloadStatus'))return
 for(const s of trip.stays){
  const c=stayCentre(s),line=document.getElementById('area-'+s.id)
  if(c&&line)line.textContent=statusText(downloadRecords[areaKey(s,c)],c)
 }
 for(const button of box.querySelectorAll('[data-a=offlineSave]'))button.disabled=!!activeDownload
 box.querySelector('[data-a=offlineCancel]').hidden=!activeDownload
}
async function refreshDownloads(){
 await Promise.resolve()
 try{
  for(const record of await cacheRecord('areas'))downloadRecords[record.key]=record
 }catch{
  if($('#downloadStatus'))$('#downloadStatus').textContent='No hay almacenamiento para más mapas en este navegador.'
 }
 updateDownloads()
}
async function offlineAction(a,key){
 if(a==='offlineCancel'){activeDownload?.abort();return}
 if(activeDownload)return
 const s=find(trip.stays,key),c=stayCentre(s)
 if(!c)return
 const keys=downloadKeys(c),code=areaKey(s,c)
 const rec={key:code,count:0,total:keys.length,bytes:0,complete:false}
 const controller=activeDownload=new AbortController()
 let message=''
 const output=t=>{if($('#downloadStatus'))$('#downloadStatus').textContent=t}
 updateDownloads()
 let transferred=0
 try{
  for(const name of keys){
   controller.signal.throwIfAborted()
   if(!streetKeys.has(name)){
    let data=await cacheRecord('tiles',name)
    if(!data){
     if(transferred>44e6)throw Error('Límite de tamaño alcanzado.')
     if(!navigator.onLine)throw Error('Vuelve a conectarte para continuar.')
     const signal=new AbortController()
     const timer=setTimeout(()=>signal.abort(),20000)
     controller.signal.onabort=()=>signal.abort()
     try{
      const res=await remoteTile(name.replaceAll('-','/')+'.pbf',signal.signal)
      if(!res.ok)throw Error(res.status===429?'El proveedor ha limitado las descargas. Prueba más tarde.':'No hay cobertura para una parte de la zona.')
      data=await res.arrayBuffer()
      if(data.byteLength&&new Uint8Array(data)[0]!==26)throw Error('Los datos del mapa no son válidos.')
      transferred+=data.byteLength
      if(transferred>50e6)throw Error('Límite de tamaño alcanzado.')
      await cacheRecord('tiles',name,data)
     }finally{clearTimeout(timer)}
    }
    rec.bytes+=data.byteLength
   }
   rec.count++
   rec.complete=rec.count===keys.length
   downloadRecords[code]=rec
   await cacheRecord('areas',code,rec)
   output(`${s.name} · ${Math.round(rec.count/rec.total*100)} %`)
   updateDownloads()
  }
  message=`Mapa de ${s.name} listo para consultar sin internet.`
 }catch(err){
  message=controller.signal.aborted?'Descarga detenida. Se conserva el progreso.':err.name==='QuotaExceededError'?'No hay espacio disponible.':err.name==='Error'?err.message:'Descarga incompleta. Revisa la conexión y el almacenamiento.'
 }finally{
  activeDownload=null;updateDownloads()
  if($('#downloadStatus'))output(message);else toast(message)
 }
}

