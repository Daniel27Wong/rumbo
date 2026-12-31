
'use strict'
// Personal files stay on the device. A full backup consists of a JSON header
// followed by unmodified images, so originals never go through localStorage.
function welcomeTravel(){
 return `<section class="hero welcome"><div class="intro"><div class="badge">${icon('Compass',15)} Mis viajes</div>
 <h1>¿Adónde vamos?</h1><p>Organiza tus días y guarda tus fotos en este dispositivo.</p></div></section>
 <section class="card block welcomeActions"><h2>Tu primer viaje</h2>
 ${btn('importTrip','Download','Importar viaje','','primary wide')}
 ${btn('newTrip','Plus','Nuevo viaje','','outline wide')}
 <p>Abre un archivo de Rumbo o empieza desde cero. Los viajes se guardan en este navegador.</p></section>`
}
function backupMenu(){
 return `<div class="backups"><h3>Datos en este dispositivo</h3>
 ${btn('importTrip','Download','Importar viaje','','outline')}
 ${trip?btn('exportTrip','Luggage','Exportar viaje sin fotos','','outline'):''}
 ${trip&&!native?btn('backupTrips','Camera','Copia de todos los viajes con fotos','','outline'):''}
 ${hosted?btn('checkUpdate','RefreshCw','Buscar actualización','','link'):''}
 <p>Las copias son privadas y sin cifrar. Guárdalas en Archivos. Los cambios no se sincronizan con otros dispositivos.</p></div>`
}
async function checkForUpdate(){
 const r=await navigator.serviceWorker?.getRegistration()
 if(!r)return toast('Abre la app desde el icono de inicio.')
 box.close()
 try{
  await r.update()
  if(!r.installing&&!r.waiting)return toast('Ya tienes la versión disponible.')
  toast('Descargando cambios. Vuelve a abrir Rumbo cuando termine.')
 }catch{toast('No se pudo comprobar. Revisa la conexión.')}
}
function triggerFile(file,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file)
 a.download=name
 document.body.append(a)
 a.click()
 a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function readOriginal(database,key){
 return new Promise((resolve,reject)=>{
  const req=database.transaction('originals').objectStore('originals').get(key)
  req.onsuccess=()=>req.result?resolve(req.result):reject(Error())
  req.onerror=()=>reject(req.error)
 })
}
async function downloadTravel(all){
 const trips=copy(all?db.trips:[trip])
 for(const t of trips)delete t.pack
 const data={format:'rumbo',version:1,active:trip.id,trips,photos:[]}
 const today=new Date().toISOString().slice(0,10)
 if(!all)return triggerFile(new Blob([JSON.stringify(data)],{type:'application/json'}),'Rumbo-viaje-'+today+'.json')
 modal('Copia privada','<p id="packing">Reuniendo los viajes y sus fotos…</p>')
 try{
  const database=await openImageDatabase(),files=[]
  for(const t of trips)for(const photo of await media('list',t.id)){
   if(!$('#packing'))return
   const file=await readOriginal(database,photo.id)
   files.push(file)
   data.photos.push({...photo,size:file.size})
  }
  const header=new Blob([JSON.stringify(data)])
  if(header.size>64*1024*1024)throw Error()
  const blob=new Blob(['RUMBO1 '+String(header.size).padStart(10,'0')+'\n',header,...files],{type:'application/octet-stream'})
  if(!$('#packing'))return
  modal('Copia privada',`<p>${trips.length} viajes · ${files.length} fotos · ${(blob.size/1e6).toFixed(1)} MB</p><p>Incluye los originales. Guarda el archivo .rumbo en un lugar privado. Puedes restaurarlo con Importar viaje.</p><button type="button" id="saveBackup" class="primary wide">Guardar copia</button>`)
  $('#saveBackup').onclick=()=>triggerFile(blob,'Rumbo-copia-'+today+'.rumbo')
 }catch{if($('#packing'))fail('No se pudo crear la copia completa. Conserva tus originales.')}
}
function verifyTravel(data){
 const requireValue=ok=>{if(!ok)throw Error('Archivo no válido')}
 const key=k=>typeof k==='string'&&/^[a-z0-9]{1,64}$/i.test(k)&&!(k in Object.prototype)
 const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&datePlus(d,0)===d
 const time=h=>typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h)
 const stamp=t=>typeof t==='string'&&t.length===16&&t[10]==='T'&&date(t.slice(0,10))&&time(t.slice(11))
 const label=s=>typeof s==='string'&&!!s.trim()
 const interval=s=>date(s.start)&&date(s.end)&&s.start<=s.end
 const list=items=>Array.isArray(items)&&items.every(p=>key(p.id))&&new Set(items.map(p=>p.id)).size===items.length
 const duration=n=>Number.isFinite(n)&&n>=0&&n<=1440
 requireValue(data.format==='rumbo'&&data.version===1&&list(data.trips)&&data.trips.length&&Array.isArray(data.photos))
 for(const t of data.trips){
  delete t.pack
  requireValue(label(t.name)&&list(t.stays)&&list(t.transfers))
  let days=0
  for(const s of t.stays){
   requireValue(label(s.name)&&label(s.country)&&interval(s)&&list(s.places)&&list(s.hotels)&&s.days&&typeof s.days==='object'&&!Array.isArray(s.days))
   days+=1+(Date.parse(s.end)-Date.parse(s.start))/86400000
   requireValue(days<=10000)
   if(s.marker)requireValue(Array.isArray(s.marker)&&s.marker.length===3&&['','below','west','east'].includes(s.marker[0])&&s.marker.slice(1).every(n=>Number.isFinite(n)&&Math.abs(n)<50))
   for(const point of [...s.places,...s.hotels]){
    requireValue(label(point.name)&&located(point))
    for(const name of ['open','close','fixed','checkin','checkout'])if(point[name])requireValue(time(point[name]))
    if(point.url)requireValue(typeof point.url==='string'&&/^https:\/\//i.test(point.url))
   }
   for(const h of s.hotels)requireValue(interval(h))
   for(const p of s.places)requireValue(duration(p.minutes)&&typeof p.type==='string'&&Object.hasOwn(kinds,p.type))
   for(const [d,day] of Object.entries(s.days)){
    requireValue(date(d)&&time(day.start)&&time(day.end)&&prefs.includes(day.priority)&&modes.includes(day.mode)&&Array.isArray(day.stops))
    for(const st of day.stops)requireValue(find(s.places,st.place)&&['','Visitada','Omitida'].includes(st.state)&&(!st.mode||modes.includes(st.mode))&&(st.minutes==null||duration(st.minutes)))
   }
  }
  for(const m of t.transfers)requireValue(find(t.stays,m.from)&&find(t.stays,m.to)&&stamp(m.departure)&&stamp(m.arrival)&&duration(m.margin)&&typeof m.mode==='string'&&Object.hasOwn(transport,m.mode))
  if(t.flights){
   requireValue(t.stays.length&&Array.isArray(t.flights)&&t.flights.length===4&&Array.isArray(t.airportLinks)&&t.airportLinks.length===2)
   for(const f of t.flights)requireValue([f.number,f.carrier,f.from,f.to].every(label)&&stamp(f.departure)&&stamp(f.arrival)&&[f.fromOffset,f.toOffset].every(x=>typeof x==='string'&&/^[+-]\d\d:\d\d$/.test(x)))
   for(const [i,l] of t.airportLinks.entries())requireValue(l.flight===i+1&&find(t.stays,l.stay)&&label(l.label)&&(!l.time||time(l.time)))
  }
 }
 for(const p of data.photos)requireValue(find(data.trips,p.trip)&&label(p.name)&&Number.isSafeInteger(p.size)&&p.size>0&&typeof p.mime==='string'&&/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(p.mime)&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(p.thumb))
}
let pendingFile
function chooseTravelFile(){
 if(blocked)return modal('Sin almacenamiento','<p>El dispositivo no permite guardar viajes aquí. Prueba desde el icono de Rumbo.</p>')
 pendingFile=null
 modal('Importar viaje','<p>Selecciona tu archivo .json o una copia .rumbo con fotos. Solo abre copias de confianza.</p><label>Archivo privado<input type="file" id="travelFile"></label><div id="travelPreview"></div>')
 $('#travelFile').onchange=async e=>{
  const file=e.target.files[0],preview=$('#travelPreview')
  pendingFile=null
  if(!file)return
  $('#error').hidden=true
  preview.textContent='Comprobando archivo…'
  try{
   const prefix=await file.slice(0,18).text()
   const binary=/^RUMBO1 \d{10}\n$/.test(prefix)
   const size=binary?Number(prefix.slice(7,17)):file.size
   if(size>64*1024*1024)throw Error()
   let start=binary?size+18:size
   const data=JSON.parse(await file.slice(binary?18:0,start).text(),(k,v)=>{
    if(['__proto__','constructor','prototype'].includes(k))throw Error()
    return v
   })
   verifyTravel(data)
   const images=data.photos.map(p=>{
    const part=file.slice(start,start+p.size,p.mime)
    start+=p.size
    return part
   })
   if(start!==file.size||!preview.isConnected||e.target.files[0]!==file)throw Error()
   pendingFile={data,images}
   const duplicate=data.trips.some(t=>find(db.trips,t.id))
   preview.innerHTML=`<h3>${esc(data.trips[0].name)}</h3><p>${nText(data.trips.length,'viaje','viajes')} · ${data.trips.reduce((n,t)=>n+t.stays.length,0)} destinos · ${images.length} fotos</p>
   ${duplicate?warn('Ya tienes una versión. Se añadirá una copia sin modificar la anterior.'):''}
   ${btn('confirmImport','Check',duplicate?'Importar como copia':'Guardar en este dispositivo','','primary wide')}`
  }catch{
   if(preview.isConnected&&e.target.files[0]===file){preview.textContent='';fail('El archivo no es una copia válida de Rumbo. Revisa que esté completo.')}
  }
 }
}
async function acceptTravelFile(){
 if(!pendingFile)return
 const {data,images}=pendingFile
 pendingFile=null
 const ids=new Map(),created=[]
 for(const t of data.trips){
  const old=t.id
  if(find(db.trips,old)){t.id=id();t.name+=' (copia)'}
  ids.set(old,t.id)
 }
 const active=find(data.trips,ids.get(data.active))||data.trips[0]
 const next={...db,trips:[...data.trips,...db.trips],active:active.id}
 modal('Importar viaje','<p>Guardando en este dispositivo…</p>')
 try{
  for(const [i,p] of data.photos.entries()){
   p.trip=ids.get(p.trip);p.id=id()
   await media('add',p.trip,p,images[i])
   created.push(p)
  }
  if(native)native.postMessage(JSON.stringify(next))
  else localStorage.setItem(storageKey,JSON.stringify(next))
 }catch{
  for(const p of created)await media('remove',p.trip,p).catch(()=>{})
  return fail('No se pudo guardar la copia. Comprueba el espacio disponible.')
 }
 db=next;trip=active;stay=null;date=null;view='overview'
 box.close();render(true);toast('Viaje guardado en este dispositivo')
}

