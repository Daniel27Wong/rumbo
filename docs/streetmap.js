
'use strict'
// The file-based app cannot fetch relative binary resources from every browser.
// Serve compressed, local PBF tiles through a MapLibre protocol.
const tileRequests=new Map()
const streetKeys=new Set([...streetPack.keys,...europePack.keys])
function RumboTile(key,data){tileRequests.get(key)?.resolve(data)}
function localTile(key){
 const embedded=document.getElementById('tile-'+key)
 if(embedded)return Promise.resolve(embedded.textContent)
 if(typeof bundledTiles!=='undefined')return bundledTile(key)
 if(tileRequests.has(key))return tileRequests.get(key).promise
 const script=document.createElement('script')
 let resolve,reject
 const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail})
 tileRequests.set(key,{promise,resolve})
 script.src='streets/'+key+'.js'
 script.onload=()=>{script.remove();tileRequests.delete(key)}
 script.onerror=()=>{script.onload();reject(Error('No se pudo leer el mapa local.'))}
 document.head.append(script)
 return promise
}
let tileEndpoint
async function remoteTile(path,signal){
 if(!navigator.onLine)throw Error('Sin red')
 const base='https://tiles.openfreemap.org/'
 if(path.startsWith('fonts/'))return fetch(base+path,{signal:AbortSignal.timeout(2000)})
 if(!tileEndpoint){
  tileEndpoint=fetch(base+'planet',{signal:AbortSignal.timeout(8000)}).then(async res=>{
   const pattern=(await res.json()).tiles[0]
   if(!pattern.startsWith(base+'planet/'))throw Error('Fuente desconocida')
   return pattern
  }).catch(err=>{tileEndpoint=null;throw err})
 }
 const [z,x,y]=path.split('/')
 return fetch((await tileEndpoint).replace('{z}',z).replace('{x}',x).replace('{y}',y.replace('.pbf','')),{signal})
}
function noCoverage(){
 document.querySelectorAll('.coverage').forEach(el=>el.hidden=false)
}
if(window.maplibregl)maplibregl.addProtocol('rumbo',async(req,controller)=>{
 const path=req.url.slice('rumbo://'.length)
 const font=path.startsWith('fonts/')
 const key=font?'font-'+parseInt(path.split('/').at(-1)):path.replace('.pbf','').replaceAll('/','-')
 const signal=controller.signal
 if(streetKeys.has(key)&&window.DecompressionStream){
  const encoded=await localTile(key)
  const buf=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
  const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
  return {data:await new Response(stream).arrayBuffer()}
 }
 try{
  if(!font){
   const offline=await cacheRecord('tiles',key).catch(()=>null)
   if(offline)return {data:offline}
  }
  const res=await remoteTile(path,signal)
  if(!res.ok)throw Error()
  return {data:await res.arrayBuffer()}
 }catch(e){
  if(signal.aborted)throw e
  if(!font){
   noCoverage()
   throw Object.assign(Error('Sin cobertura'),{status:404})
  }
  return {data:new ArrayBuffer(0)}
 }
})
function streetStyle(compact=false){
 const layers=[{id:'paper',type:'background',paint:{'background-color':'#f5f2ea'}}]
 function addLayer(id,src,type,paint,filter,layout={},minzoom=0){
  layers.push({id,source:'city','source-layer':src,type,paint,layout,minzoom,...(filter?{filter}:{})})
 }
 const group=(...types)=>['in',['get','class'],['literal',types]]
 const scale=(a,b,c)=>['interpolate',['linear'],['zoom'],10,a,14,b,18,c]
 addLayer('woods','landcover','fill',{'fill-color':'#cce3c3'},group('wood','grass','farmland'))
 addLayer('land','landuse','fill',{'fill-color':['match',['get','class'],['park','grass','garden','cemetery','recreation_ground','forest'],'#bcdfb6',['hospital','school','college','university'],'#f2e2d8',['industrial','commercial'],'#ebe8e3','#eeeae2']})
 addLayer('green','park','fill',{'fill-color':'#b4dca5','fill-opacity':.58})
 addLayer('water','water','fill',{'fill-color':'#a3dbe9'})
 addLayer('river','waterway','line',{'line-color':'#9bd3e6','line-width':scale(.8,2,6)})
 addLayer('blocks','building','fill',{'fill-color':'#e5dcd1','fill-outline-color':'#d6cec6'},null,{},14)
 addLayer('borders','boundary','line',{'line-color':'#b4afb2','line-dasharray':[4,3],'line-width':1},['<=',['get','admin_level'],4])
 addLayer('rail','transportation','line',{'line-color':'#bbb9b4','line-width':scale(.6,1.7,4),'line-dasharray':[3,1]},group('rail','transit'))
 const major=group('motorway','trunk','primary','secondary','tertiary')
 const minor=group('minor','service','residential','unclassified','living_street')
 const join={'line-join':'round','line-cap':'round'}
 addLayer('paths','transportation','line',{'line-color':'#fff','line-width':scale(.2,1.8,6)},group('path','track','pedestrian'),join,13)
 for(const [kind,filter,w] of [['minor',minor,[.45,4,17]],['main',major,[1.5,7,26]]]){
  addLayer(kind+'-edge','transportation','line',{'line-color':kind==='main'?'#e4c493':'#dad7d2','line-width':scale(...w.map(n=>n+1.3))},filter,join)
  addLayer(kind,'transportation','line',{'line-color':kind==='main'?'#ffe2a6':'#fff','line-width':scale(...w)},filter,join)
 }
 const label={'text-font':['Noto Sans Regular'],'text-field':['coalesce',['get','name:es'],['get','name'],['get','name:latin']]}
 const ink={'text-color':'#455765','text-halo-color':'#fffffff5','text-halo-width':1.5}
 addLayer('cities','place','symbol',ink,group('city','town','country','suburb','neighbourhood'),{...label,'text-size':scale(13,15,19),'text-padding':10})
 addLayer('street-names','transportation_name','symbol',ink,null,{...label,'symbol-placement':'line','symbol-spacing':310,'text-max-angle':35,'text-size':scale(9,12,15),'text-padding':3},11)
 if(darkInterface()){
  const palette={
   '#f5f2ea':'#22303a','#cce3c3':'#233e3c','#bcdfb6':'#244841','#f2e2d8':'#41383f',
   '#ebe8e3':'#2b3642','#eeeae2':'#263540','#b4dca5':'#235646','#a3dbe9':'#0e2236',
   '#9bd3e6':'#153450','#e5dcd1':'#3c4853','#d6cec6':'#475462','#b4afb2':'#738499',
   '#bbb9b4':'#84909a','#fff':'#647587','#e4c493':'#706454','#dad7d2':'#384956',
   '#ffe2a6':'#c9a875','#455765':'#edf5ff','#fffffff5':'#142535ef'
  }
  const tone=v=>Array.isArray(v)?v.map(tone):typeof v==='string'&&Object.hasOwn(palette,v)?palette[v]:v
  for(const layer of layers)for(const key in layer.paint)layer.paint[key]=tone(layer.paint[key])
 }
 // Reuse the regional tiles for the transition to the city scale.
 const regional=layers.slice(1).filter(l=>l.minzoom<7).map(l=>({...l,id:'region-'+l.id,source:'region',maxzoom:7}))
 const countries=regional.find(l=>l.id==='region-cities')
 if(compact){
  countries.filter=['==',['get','class'],'country']
  countries.layout['text-field']=['coalesce',['get','name:es'],['get','name:en'],'']
  countries.layout['text-size']=12
 }
 for(const l of layers.slice(1))l.minzoom=Math.max(7,l.minzoom)
 layers.splice(1,0,...regional)
 return {version:8,glyphs:'rumbo://fonts/{fontstack}/{range}.pbf',sources:{region:{type:'vector',tiles:['rumbo://{z}/{x}/{y}.pbf'],minzoom:0,maxzoom:5},city:{type:'vector',tiles:['rumbo://{z}/{x}/{y}.pbf'],minzoom:7,maxzoom:14,attribution:'<a href="https://openfreemap.org/" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'}},layers}
}
const cityCentres={barcelona:[2.171,41.39],roma:[12.483,41.896],lisboa:[-9.144,38.716],madrid:[-3.703,40.416],valencia:[-.376,39.47]}
const located=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180
const lonLat=p=>[p.lon,p.lat]
let streetMap=null,smallMap=null
function closeStreetMap(){streetMap?.remove();streetMap=null}
function streetFrame(id='streets'){
 return `<div class="streetFrame"><div id="${id}" class="streets"></div><div hidden class="coverage">Faltan calles en parte de esta zona. Acerca el mapa o comprueba la conexión.</div></div>`
}
function openStreets({el,centre,zoom,fit=[],pins=[],photos=[],selectPoint,focusPin,onMove,geo}){
 const root=document.getElementById(el)
 if(!root)return null
 let map
 try{
  map=new maplibregl.Map({container:root,style:streetStyle(el==='miniMap'),center:centre||[2.17,41.39],zoom:zoom??14.6,attributionControl:false,maxZoom:20,minZoom:1,renderWorldCopies:false,dragRotate:false,locale:{'NavigationControl.ZoomIn':'Acercar','NavigationControl.ZoomOut':'Alejar'}})
 }catch{
  root.innerHTML=warn('No se pudo iniciar el mapa. Activa la aceleración gráfica del navegador.')
  return null
 }
 map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right')
 map.addControl(new maplibregl.AttributionControl({compact:false,customAttribution:[]}))
 map.addControl(new maplibregl.ScaleControl({maxWidth:82}),'bottom-left')
 if(fit.length>1){
  const bounds=fit.reduce((b,p)=>b.extend(lonLat(p)),new maplibregl.LngLatBounds())
  const refit=()=>map.fitBounds(bounds,{padding:Math.min(60,root.clientWidth*.19,root.clientHeight*.24),maxZoom:15.6,duration:0})
  refit()
  if(el==='miniMap')map.on('resize',refit)
 }else if(fit.length===1)map.jumpTo({center:lonLat(fit[0]),zoom:15.6})
 function marker(p,content,cls,action,title){
  const node=document.createElement(action?'button':'span')
  node.className=cls;node.innerHTML=content;node.title=title
  if(action){
   node.type='button'
   node.setAttribute('aria-label',title)
   node.onclick=e=>{e.preventDefault();e.stopPropagation();action()}
  }
  return new maplibregl.Marker({element:node,anchor:'center'}).setLngLat(lonLat(p)).addTo(map)
 }
 // Fan out the close stops only at regional zoom. All coordinates stay exact.
 for(const p of pins)if(located(p)){
  const mark=marker(p,p.symbol,p.kind,p.action,p.name)
  const delta=p.marker?.slice(1)
  if(delta){
   const separate=()=>{
    const scale=Math.max(0,Math.min(1,(6.3-map.getZoom())/1.8))
    mark.setOffset(delta.map(v=>v*scale))
   }
   separate()
   map.on('zoom',separate)
  }
 }
 if(located(geo))marker(geo,'','blueDot',null,'Mi posición')
 let clusters=[]
 function groupPhotos(){
  clusters.forEach(m=>m.remove());clusters=[]
  const groups=[]
  for(const photo of photos.filter(located)){
   const xy=map.project(lonLat(photo))
   const close=groups.find(g=>g.xy.dist(xy)<53)
   if(close)close.items.push(photo)
   else groups.push({xy,items:[photo]})
  }
  for(const {items} of groups){
   const p=items[0]
   const overlap=pins.some(pin=>map.project(lonLat(pin)).dist(map.project(lonLat(p)))<36)
   clusters.push(marker(p,`<img alt="" src="${esc(p.thumb)}">${items.length>1?`<b>${items.length}</b>`:''}`,'photoPin',()=>openViewer(items,p.id),nText(items.length,'foto','fotos')+' · '+p.name).setOffset(overlap?[0,-42]:[0,0]))
  }
 }
 if(photos.length){groupPhotos();map.on('zoomend',groupPhotos)}
 let cross
 function pinpoint(p){
  cross?.remove()
  cross=marker(p,icon('MapPin',22),'selectedPin',null,'Ubicación elegida')
 }
 if(focusPin)pinpoint(focusPin)
 if(selectPoint)map.on('click',e=>{
  const p={lat:+e.lngLat.lat.toFixed(6),lon:+e.lngLat.wrap().lng.toFixed(6)}
  pinpoint(p);selectPoint(p)
 })
 if(onMove)map.on('moveend',()=>onMove(map))
 map.on('movestart',()=>{const note=root.parentNode?.querySelector('.coverage');if(note)note.hidden=true})
 map.on('error',()=>{const note=root.parentNode?.querySelector('.coverage');if(note)note.hidden=false})
 return map
}

