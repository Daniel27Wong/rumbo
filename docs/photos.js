
'use strict'
// Keep original images out of the itinerary JSON. Only thumbnails are read
// when opening an album. On iOS the bridge stores files in Application Support.
let imageDatabase
function openImageDatabase(){
 if(!imageDatabase)imageDatabase=new Promise((resolve,reject)=>{
  const req=indexedDB.open('rumbo.photos',1)
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('photos',{keyPath:'id'}).createIndex('trip','trip')
   req.result.createObjectStore('originals')
  }
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 return imageDatabase
}
function dataURL(blob){
 return new Promise((ok,fail)=>{
  const reader=new FileReader()
  reader.onload=()=>ok(reader.result)
  reader.onerror=()=>fail(reader.error)
  reader.readAsDataURL(blob)
 })
}
async function media(action,tripId,photo={},file){
 const bridge=window.webkit?.messageHandlers?.photos
 if(bridge){
  const response=await bridge.postMessage({action,tripId,photo:JSON.parse(JSON.stringify(photo)),content:file?(await dataURL(file)).split(',')[1]:''})
  if(action==='list')return JSON.parse(response)
  if(action==='read')return 'data:'+photo.mime+';base64,'+response
  return
 }
 const db=await openImageDatabase()
 return new Promise((resolve,reject)=>{
  const read=['list','read'].includes(action)
  const tx=db.transaction(['photos','originals'],read?'readonly':'readwrite')
  const meta=tx.objectStore('photos'),orig=tx.objectStore('originals')
  let req
  if(action==='list')req=meta.index('trip').getAll(tripId)
  if(action==='read')req=orig.get(photo.id)
  if(action==='add'){orig.add(file,photo.id);meta.add(photo)}
  if(action==='update')meta.put(photo)
  if(action==='remove'){orig.delete(photo.id);meta.delete(photo.id)}
  tx.onabort=()=>reject(tx.error)
  tx.oncomplete=()=>{
   if(action==='read'&&!req.result)return reject(Error('No se encuentra el original.'))
   resolve(action==='read'?URL.createObjectURL(req.result):req?.result)
  }
 })
}
let album={trip:null,photos:[],scope:'',style:'collage'},viewerItems=[],viewerPhoto,viewerUrl,photoForm,busyPhotos=false
function albumInit(){
 if(album.trip===trip.id)return
 const current=album={trip:trip.id,photos:[],scope:'',style:'collage',loading:true}
 media('list',trip.id).then(photos=>{
  current.photos=photos.sort((a,b)=>b.saved-a.saved)
 }).catch(()=>current.error=true).finally(()=>{
  current.loading=false
  if(current===album&&(view==='photos'||view==='stay'&&section==='photos'||view==='map'&&!nav.sim))render()
 })
}
function albumScope(){return view==='stay'?stay.id:album.scope}
function albumItems(){
 const scope=albumScope()
 return album.photos.filter(p=>!scope||p.stay===scope)
}
function photoLocation(p){
 const s=find(trip.stays,p.stay)
 const place=s&&find([...s.places,...s.hotels],p.place)
 return [s?.name,place?.name|| (located(p)?'Ubicación guardada':'')].filter(Boolean).join(' · ')||trip.name
}
function albumPage(){
 if(album.loading)return empty('Abriendo fotos…')
 if(album.error)return warn('No se pudo abrir el álbum en este dispositivo. Revisa los permisos de almacenamiento.')
 const items=albumItems(),pins=items.filter(located)
 const chips=view==='stay'?'':`<div class="photoChips">${[['','Todo el viaje'],...trip.stays.map(s=>[s.id,s.name+(trip.stays.filter(x=>x.name===s.name).length>1?' · '+fmt(s.start):'')])].map(([key,t])=>btn('photosFilter','',esc(t),key,album.scope===key?'chosen':'outline')).join('')}</div>`
 const tools=`<div class="row between albumHead"><h2>Fotos <small>${items.length}</small></h2><div class="row">
 ${items.length?`<div class="switch">${btn('photosStyle','Rows3','Collage','collage',album.style==='collage'?'chosen':'')}${btn('photosStyle','Map','Mapa','map',album.style==='map'?'chosen':'')}</div>`:''}
 ${btn('photosAdd','Plus','Añadir fotos','','primary')}</div></div>${chips}`
 if(!items.length)return tools+`<div class="card albumEmpty"><div class="prints"><img src="${poster('praga')}" alt=""><img src="${poster('roma')}" alt=""><img src="${poster('valencia')}" alt=""></div><h2>Tu viaje en fotos</h2><p>Guarda tus recuerdos en este dispositivo y explóralos por destino o en el mapa.</p>${btn('photosAdd','Camera','Elegir fotos','','primary')}</div>`
 const collage=list=>`<div class="collage" data-size="${list.length}">${list.map(p=>`<button data-a="photosOpen" data-id="${p.id}" aria-label="Abrir ${esc(p.name)}"><img src="${esc(p.thumb)}" alt="${esc(p.name)}" loading="lazy">${located(p)?`<span>${icon('MapPin',15)}</span>`:''}</button>`).join('')}</div>`
 if(album.style==='map'){
  const others=items.filter(p=>!located(p))
  return tools+(pins.length?streetFrame()+`<p class="caption">${nText(pins.length,'foto con ubicación','fotos con ubicación')} · Toca una miniatura para abrirla.</p>`:'')+(others.length?`<h3>Sin ubicación</h3><p class="caption">Abre una foto y pulsa Editar para elegir su lugar en el mapa.</p>${collage(others)}`:'')
 }
 return tools+[...trip.stays,{id:'',name:'Del viaje'}].map(s=>{
  const pics=items.filter(p=>p.stay===s.id)
  return pics.length?`<section class="photoGroup"><div class="row between"><h3>${esc(s.name)}</h3><p>${s.start?span(s)+' · ':''}${nText(pics.length,'foto','fotos')}</p></div>${collage(pics)}</section>`:''
 }).join('')
}
function showPhotoMap(){
 const pins=albumItems().filter(located)
 if(!pins.length)return
 streetMap=openStreets({el:'streets',fit:pins,photos:pins})
}
function imageLoad(url){
 return new Promise((ok,fail)=>{
  const img=new Image()
  img.onload=()=>ok(img)
  img.onerror=()=>fail(Error('Formato no compatible.'))
  img.src=url
 })
}
async function addPhoto(file,settings,order){
 const url=URL.createObjectURL(file)
 let thumb
 try{
  const img=await imageLoad(url)
  const canvas=document.createElement('canvas')
  const ratio=Math.min(1,600/Math.max(img.naturalWidth,img.naturalHeight))
  canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  thumb=canvas.toDataURL('image/jpeg',.8)
 }finally{URL.revokeObjectURL(url)}
 let coords=settings.point
 if(!coords&&settings.gps){
  try{
   const info=await exifr.gps(file)
   const p={lat:info?.latitude,lon:info?.longitude}
   if(located(p))coords=p
  }catch{}
 }
 const photo={id:id(),trip:settings.tripId,stay:settings.scope,place:settings.place,name:file.name,thumb,mime:file.type||'image/jpeg',saved:order,...coords}
 await media('add',settings.tripId,photo,file)
 return photo
}
function photoDialog(){return $('#mediaDialog')}
function releaseViewer(){
 if(viewerUrl?.startsWith('blob:'))URL.revokeObjectURL(viewerUrl)
 viewerUrl=null
 smallMap?.remove();smallMap=null
}
function photoSheet(content,cls=''){
 releaseViewer()
 const panel=photoDialog()
 panel.className=cls
 panel.innerHTML=content
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
function openViewer(items,key){
 const p=find(items,key)
 if(!p)return
 viewerItems=items
 viewerPhoto=p
 const i=items.indexOf(p)
 const arrow=(dir,n,title)=>items.length>1?btn('photosNext',n,'',dir,'photoArrow',title):''
 photoSheet(`<div class="photoBar row between"><span>${i+1} de ${items.length}</span><div class="row">${btn('photosZoom','Expand','','','','Ampliar o ajustar')}${btn('photosClose','X','','','','Cerrar foto')}</div></div>
 <div class="stage">${arrow(-1,'ChevronLeft','Foto anterior')}<div class="imagePort"><img src="${esc(p.thumb)}" alt="${esc(p.name)}"></div>${arrow(1,'ChevronRight','Foto siguiente')}</div>
 <div class="photoFoot"><div><strong>${esc(photoLocation(p))}</strong><p>${esc(p.name)}</p></div><div class="row">${located(p)?btn('photosWhere','Map','Ver mapa'):''}${btn('photosEdit','Pencil','Editar')}${btn('photosDelete','Trash2','','','','Eliminar del álbum')}</div></div>`,'viewer')
 const img=$('.imagePort img')
 media('read',trip.id,p).then(url=>{
  if(!img.isConnected||!photoDialog().open){if(url.startsWith('blob:'))URL.revokeObjectURL(url);return}
  viewerUrl=url
  img.src=url
  img.dataset.original='true'
 }).catch(()=>{if(img.isConnected)$('.photoFoot p').textContent='No se pudo leer el original. Se muestra la miniatura.'})
}
function showWhere(){
 const p=viewerPhoto
 photoSheet(`<div class="row between"><h2>${esc(photoLocation(p))}</h2>${btn('photosReturn','X','','','','Volver a la foto')}</div>${streetFrame('singleMap')}<p>${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</p>${btn('photosReturn','ChevronLeft','Volver a la foto','','link')}`,'singleMap')
 smallMap=openStreets({el:'singleMap',centre:lonLat(p),zoom:16,focusPin:p})
}
function photoOptions(){
 const s=find(trip.stays,photoForm.scope)
 const points=s?[...s.places,...s.hotels]:[]
 return select('photoPlace','Lugar',photoForm.place,[['',photoForm.editing?'Sin lugar guardado':'Usar ubicación de cada foto'],...points.map(p=>[p.id,p.name])])
}
function editPoint(){
 const f=photoForm
 smallMap?.remove();smallMap=null
 const s=find(trip.stays,f.scope)
 const points=s?[...s.places,...s.hotels]:[]
 const place=find(points,f.place)
 const p=place||f.point
 $('#pinPanel').innerHTML=`<div class="row between"><p>${p?`${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`:'Sin punto manual'}</p>${p?btn('photosClear','','Quitar punto','','link'):''}</div>
 ${f.pinMode?streetFrame('choosePoint')+'<p>Toca el mapa para marcar un punto.</p>':btn('photosChoose','MapPin','Marcar en el mapa','','outline')}`
 if(f.pinMode){
  const centre=p?lonLat(p):(s&&stayCentre(s)?lonLat(stayCentre(s)):null)||(points.length?lonLat(points[0]):[2,40])
  smallMap=openStreets({el:'choosePoint',centre,zoom:p?15.5:s?14.6:4,focusPin:p,selectPoint:pt=>{
   f.point=pt;f.place=''
   $('[name=photoPlace]').value=''
   $('#pinPanel .row').innerHTML=`<p>${pt.lat.toFixed(5)}, ${pt.lon.toFixed(5)}</p>${btn('photosClear','','Quitar punto','','link')}`
  }})
 }
}
function showPhotoForm(editing,point=null){
 const p=editing?viewerPhoto:null
 photoForm={editing,scope:p?.stay??(view==='map'?stay.id:albumScope()),place:p?.place||'',point:p&&located(p)?{lat:p.lat,lon:p.lon}:point,tripId:trip.id}
 photoSheet(`<div class="row between"><h2>${editing?'Editar foto':'Añadir fotos'}</h2>${btn(editing?'photosReturn':'photosClose','X','','','','Cerrar')}</div>
 <form id="photoForm">
 ${editing?field('caption','Título',p.name,'text','required maxlength="180"'):`<label>Imágenes<input type="file" name="files" required multiple accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"></label>`}
 ${select('photoScope','Destino',photoForm.scope,[['','Todo el viaje'],...trip.stays.map(s=>[s.id,s.name+' · '+span(s)])])}
 <div id="photoOptions">${photoOptions()}</div><div id="pinPanel"></div>
 ${editing?'':`<label class="check"><input type="checkbox" name="gps" checked>Leer la ubicación de las fotos si está disponible</label><p>Un lugar o punto manual se aplica a todas las seleccionadas. Las fotos se guardan en este dispositivo.</p>`}
 <p id="photoStatus" role="status"></p><button class="primary wide" type="submit">Guardar</button></form>`)
 editPoint()
}
function photoFailure(){
 const el=$('#photoStatus')
 if(el)el.textContent='No se pudo guardar el cambio. Revisa el espacio disponible.'
}
async function submitPhotos(form){
 if(busyPhotos)return
 const f=photoForm
 const s=find(trip.stays,f.scope)
 const place=s&&find([...s.places,...s.hotels],f.place)
 const point=place?{lat:place.lat,lon:place.lon}:f.point
 const status=$('#photoStatus')
 const controls=photoDialog().querySelectorAll('input,select,button')
 const data=new FormData(form)
 busyPhotos=true
 controls.forEach(el=>el.disabled=true)
 try{
  if(f.editing){
   const p={...viewerPhoto,name:data.get('caption').trim()||viewerPhoto.name,stay:f.scope,place:f.place,lat:point?.lat,lon:point?.lon}
   await media('update',trip.id,p)
   Object.assign(viewerPhoto,p)
   if(overviewStreet){box.close()}
   render();openViewer(viewerItems,p.id)
  }else{
   const files=data.getAll('files')
   const failed=[],saved=[],order=Date.now()
   for(const [i,file] of files.entries()){
    status.textContent='Guardando '+(i+1)+' de '+files.length+'…'
    try{
     saved.push(await addPhoto(file,{...f,point,gps:data.has('gps')},order-i))
    }catch{failed.push(file.name)}
   }
   album.photos.unshift(...saved)
   if(view==='photos'&&album.scope)album.scope=f.scope
   if(view==='stay'&&f.scope!==stay.id){view='photos';album.scope=f.scope}
   render()
   if(failed.length){
    photoSheet(`<h2>Se guardaron ${saved.length} de ${files.length}</h2><p>Revisa el formato y el espacio disponible. Faltan ${esc(failed.join(', '))}.</p>${btn('photosClose','Check','Aceptar','','primary')}`)
   }else{
    photoDialog().close()
    toast(nText(saved.length,'foto guardada','fotos guardadas'))
   }
  }
 }catch{photoFailure()}
 finally{busyPhotos=false;controls.forEach(el=>el.disabled=false)}
}
function photoAction(a,key){
 switch(a){
 case 'photosStyle':album.style=key;return render()
 case 'photosFilter':album.scope=key;return render()
 case 'photosOpen':return openViewer(albumItems(),key)
 case 'photosAdd':return showPhotoForm(false)
 case 'photosAt':box.close();return showPhotoForm(false,nav.pin)
 case 'photosEdit':return showPhotoForm(true)
 case 'photosClose':return photoDialog().close()
 case 'photosWhere':return showWhere()
 case 'photosReturn':return openViewer(viewerItems,viewerPhoto.id)
 case 'photosZoom':$('.imagePort').classList.toggle('zoomed');return
 case 'photosNext':{
  const i=(viewerItems.indexOf(viewerPhoto)+Number(key)+viewerItems.length)%viewerItems.length
  return openViewer(viewerItems,viewerItems[i].id)
 }
 case 'photosChoose':photoForm.pinMode=true;return editPoint()
 case 'photosClear':photoForm.point=null;photoForm.place='';$('[name=photoPlace]').value='';return editPoint()
 case 'photosDelete':return photoSheet(`<h2>¿Eliminar esta foto?</h2><p>Solo se quitará la copia de Rumbo. Se conservará el archivo de origen.</p><p id="photoStatus"></p><div class="row between">${btn('photosReturn','','Cancelar')}${btn('photosRemove','Trash2','Eliminar','','primary')}</div>`)
 case 'photosRemove':{
  if(busyPhotos)return
  const p=viewerPhoto
  busyPhotos=true
  return media('remove',trip.id,p).then(()=>{
   album.photos=album.photos.filter(item=>item.id!==p.id)
   if(overviewStreet)box.close()
   photoDialog().close();render()
  }).catch(photoFailure).finally(()=>busyPhotos=false)
 }
 }
}
function initPhotoEvents(){
 const panel=photoDialog()
 panel.addEventListener('cancel',e=>{if(busyPhotos)e.preventDefault()})
 panel.addEventListener('close',()=>{if(!panel.open){releaseViewer();panel.innerHTML='';viewerItems=[];viewerPhoto=null}})
 panel.addEventListener('keydown',e=>{
  if(!panel.classList.contains('viewer'))return
  if(['ArrowLeft','ArrowRight'].includes(e.key))photoAction('photosNext',e.key==='ArrowLeft'?-1:1)
 })
 let start
 panel.addEventListener('touchstart',e=>{
  start=e.touches.length===1&&e.target.closest('.imagePort:not(.zoomed)')?e.touches[0]:null
 },{passive:true})
 panel.addEventListener('touchend',e=>{
  if(!start)return
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
  if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.6)photoAction('photosNext',dx>0?-1:1)
  start=null
 })
 panel.addEventListener('dblclick',e=>{if(e.target.closest('.imagePort'))photoAction('photosZoom')})
 panel.addEventListener('change',e=>{
  if(e.target.name==='photoScope'){
   photoForm.scope=e.target.value
   if(photoForm.place)photoForm.point=null
   photoForm.place=''
   $('#photoOptions').innerHTML=photoOptions()
   editPoint()
  }
  if(e.target.name==='photoPlace'){photoForm.place=e.target.value;photoForm.point=null;editPoint()}
 })
}

