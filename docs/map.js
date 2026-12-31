
'use strict'
let mapData={}
function mapPage(){
 const d=date||stay.start,day=getDay(stay,d)
 const graph=trip.pack&&stay.name.trim().toLowerCase()==='barcelona'?trip.pack:null
 if(!nav.sim)return realMapPage(day,graph)
 const lodging=hotels(stay,d),home=find(lodging,nav.home)||lodging.at(-1)
 const pending=day.stops.find(t=>!t.state)
 const target=nav.returning?home:find(stay.places,nav.target||pending?.place)
 const initial=schedule(trip,stay,d,day).start
 const position=nav.position||(inside(initial)?initial:{lat:41.389,lon:2.166})
 const at=mins(nav.time)
 const choices=nav.returning?modes.filter(m=>nav.bike||m!=='Bici'):[nav.mode]
 const routes=graph&&target?choices.map(m=>route(graph,position,target,at,m,d)):[]
 const best=routes.slice().sort((a,b)=>a.minutes-b.minutes)[0]
 const notice=routes.find(r=>r.notice)?.notice
 const others=nav.country?trip.stays.filter(s=>s.country.toLowerCase()===stay.country.toLowerCase()&&s!==stay).flatMap(s=>s.places):[]
 const points=[...stay.places,...lodging,...others]
 const toilets=graph&&nav.wc?publicToilets(graph):[]
 const local=graph&&!nav.country
 const shown=local?points.filter(inside):points
 const bounds=local?zone:{west:Math.min(...points.map(p=>p.lon)),east:Math.max(...points.map(p=>p.lon)),south:Math.min(...points.map(p=>p.lat)),north:Math.max(...points.map(p=>p.lat))}
 const xy=p=>[24+(bounds.east===bounds.west?156:312*(p.lon-bounds.west)/(bounds.east-bounds.west)),24+(bounds.north===bounds.south?156:312*(bounds.north-p.lat)/(bounds.north-bounds.south))]
 const line=(pts,color,width,dash='')=>`<polyline points="${pts.map(p=>xy(p).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}" pointer-events="none"/>`
 const marker=(p,label,bg,a,key)=>`<g transform="translate(${xy(p)})" data-a="${a}" data-id="${key}" style="cursor:pointer"><circle r="12" fill="${bg}" stroke="white" stroke-width="2"/><text font-size="11" font-weight="bold" y="4" text-anchor="middle" fill="white">${label}</text></g>`
 const streets=local?graph.edges.filter(e=>!e.line).map(e=>line([graph.nodes[e.a],graph.nodes[e.b]],'#fff',8)).join(''):''
 const path=day.stops.filter(st=>st.state!=='Omitida').map(st=>find(stay.places,st.place)).filter(p=>shown.includes(p))
 mapData={shown,toilets,target,pending,graph,position,d,local,home}
 const explanation=best&&!best.error?`<h3>${duration(best.minutes)} · Llegada ${clock(best.arrive)}</h3>
 <p>${best.legs.some(l=>l.line)?'Transporte público · Horario programado':best.mode==='Bici'?'Bici':'A pie'} · Salida ${localHour(nav.time)}</p>
 ${best.legs.filter(l=>l.line).map(l=>`<p>${l.line} · ${stationNames[l.a]} ${clock(l.depart)} → ${stationNames[l.b]} ${clock(l.arrive)} · Espera ${l.wait} min</p>`).join('')}`:''
 return `<div class="row wrap toolbar">${btn('streetView','Map','Volver a calles','','primary')}${graph?btn('wc','Toilet',nav.wc?'Ocultar baños':'Baños gratuitos','','outline'):btn('download','Download','Sin conexión','','outline')}${btn('country','Map',nav.country?'Ver estancia':'Ver país','','outline')}${graph?btn('gps','LocateFixed','Mi posición','','outline'):''}</div>
 <section class="mapgrid"><div class="card board">
 ${local?'<p>Simulación · Barcelona · Red ficticia</p>':'<p>Esquema de coordenadas · Sin mapa de calles</p>'}
 <svg id="grid" viewBox="0 0 360 360" data-a="${local?'pin':'noop'}" role="img" aria-label="Plano de lugares">
 ${streets}${local?path.slice(1).map((p,i)=>line(route(graph,path[i],p,at,nav.mode,d).points||[],'#d15032',2,'4 5')).join(''):line(path,'#d15032',2,'4 5')}${local&&best?.points?line(best.points,'#166f95',5):''}
 ${shown.map((p,i)=>{
 const n=day.stops.findIndex(st=>st.place===p.id)
 return marker(p,n!==-1?n+1:lodging.includes(p)?'H':'•',n!==-1?'#e54f31':'#183e4c','point',i)
 }).join('')}
 ${local?toilets.map((p,i)=>marker(p,'WC','#137b60','toiletInfo',i)).join(''):''}
 ${local&&inside(position)?`<circle cx="${xy(position)[0]}" cy="${xy(position)[1]}" r="6" fill="#1076cc" stroke="white" stroke-width="2" pointer-events="none"/>`:''}
 </svg>
 ${local?`<p>Azul · ${nav.real?'Posición GPS':'Posición simulada'}. Toca el plano para cambiar el punto de partida o guardar un lugar. ${nText(points.length-shown.length,'punto','puntos')} fuera de la zona.</p>`:''}
 </div><div>
 ${local?`<div class="card block"><p>${fmt(d)} · ${nav.returning?'Regreso al hospedaje':'Próxima parada'}</p><h2>${esc(target?.name||'Selecciona un lugar')}</h2>
 ${pair(field('time','Hora de prueba',nav.time,'time','id="testTime"'),select('mode','Transporte',nav.mode,modes))}
 ${explanation}${best?.error?warn(best.error):''}${notice?warn(notice):''}
 ${target&&pending?.place===target.id?`<div class="row wrap">${btn('visited','Check','Visitada','','primary')}${btn('skip','ArrowRight','Saltar','','outline')}</div>`:''}
 ${home?btn(nav.returning?'resume':'goHome','BedDouble',nav.returning?'Retomar itinerario':'Regresar al hospedaje','','link')+`<label class="check"><input type="checkbox" id="bike" ${nav.bike?'checked':''}>Considerar bici al regresar</label>`:''}
 </div>`:graph?'':warn('Sin red descargada. Se muestran los lugares guardados.')}
 <div class="card block"><h3>Lugares en el plano</h3>${shown.map((p,i)=>btn('point',lodging.includes(p)?'BedDouble':'MapPin',esc(p.name),i,'item')).join('')||empty('No hay lugares en esta zona.')}</div>
 </div></section>`
}
function receivePosition(lat,lon){
 if(view!=='map')return
 if(!nav.sim&&lat!=null){nav.gps={lat,lon};nav.origin='GPS';nav.camera=nav.routing?null:{centre:[lon,lat],zoom:16};return render()}
 if(lat==null||!inside({lat,lon}))return toast(lat==null?'Ubicación no disponible. Se conserva el plano.':'GPS fuera de la zona de prueba. Se conserva la posición anterior.')
 nav.real=true;nav.position={lat,lon};render()
}
function mapAction(a,key,e){
 const {shown,toilets,target,pending,graph,position,d,local}=mapData
 switch(a){
 case 'streetView':nav.sim=false;nav.country=false;break
 case 'simulation':nav.sim=true;nav.country=false;break
 case 'togglePhotos':nav.hidePhotos=!nav.hidePhotos;break
 case 'fitAll':nav.fit=true;nav.camera=null;break
 case 'cityView':nav.fit=false;nav.country=false;nav.camera=null;break
 case 'pin':{
  const svg=$('#grid'),point=svg.createSVGPoint()
  point.x=e.clientX;point.y=e.clientY
  const xy=point.matrixTransform(svg.getScreenCTM().inverse())
  nav.pin={lat:+(zone.north-(xy.y-24)/312*.03).toFixed(6),lon:+(zone.west+(xy.x-24)/312*.036).toFixed(6)}
  if(!inside(nav.pin))return
  return modal('Punto del plano',btn('simulate','Navigation','Simular mi posición','','primary')+add('Guardar como lugar','place'))
 }
 case 'simulate':nav.position=nav.pin;nav.real=false;nav.pin=null;break
 case 'point':{
  const p=shown[+key]
  const own=stay.places.includes(p)
  nav.pin={lat:p.lat,lon:p.lon}
  const link='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.name+', '+p.lat+','+p.lon)
  return modal(p.name,`<p>${p.lat}, ${p.lon}</p><p>${esc(p.note)}</p><p>${p.open||p.close?(p.open||'?')+' – '+(p.close||'?'):'Horario desconocido'}</p>`+
  (local&&own?btn('navigate','Navigation','Ir a este punto',p.id,'primary'):'')+
  (!nav.sim?btn('journeyTo','Navigation','Cómo llegar',p.id,'primary')+btn('photosAt','Camera','Añadir fotos aquí','','outline')+btn('centerPlace','LocateFixed','Centrar',key,'outline'):'')+
  (own?btn('place','Pencil','Editar lugar',stay.id+'|'+p.id,'link'):'')+
  `<p><a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Consultar reseñas en Google Maps ↗</a></p>`)
 }
 case 'centerPlace':box.close();streetMap?.flyTo({center:lonLat(shown[+key]),zoom:16.5});return
 case 'navigate':nav.target=key;nav.returning=false;break
 case 'country':nav.country=!nav.country;nav.camera=null;nav.fit=nav.country;break
 case 'wc':nav.country=false;nav.wc=!nav.wc;break
 case 'toiletInfo':{
  const p=toilets[+key]
  return modal(p.name,`<p>Acceso público y gratuito · Datos ficticios</p><p>${p.hours}</p><p>${p.lat}, ${p.lon} · ${distance(p,position).toFixed(2)} km en línea recta</p>`)
 }
 case 'visited':case 'skip':
  pending.state=a==='visited'?'Visitada':'Omitida'
  if(a==='visited'&&inside(target)){nav.position=target;nav.real=false}
  nav.target=null;save();break
 case 'goHome':{
  const hs=hotels(stay,d)
  if(hs.length>1)return modal('Elegir hospedaje',hs.map(h=>btn('chooseHome','BedDouble',esc(h.name),h.id,'item')).join(''))
  nav.returning=true;break
 }
 case 'chooseHome':nav.home=key;nav.returning=true;break
 case 'resume':nav.returning=false;break
 case 'gps':
  nav.country=false
  if(window.webkit?.messageHandlers?.location)return window.webkit.messageHandlers.location.postMessage('once')
  if(!navigator.geolocation)return receivePosition(null)
  return navigator.geolocation.getCurrentPosition(p=>receivePosition(p.coords.latitude,p.coords.longitude),()=>receivePosition(null),{timeout:8000})
 default:return
 }
 box.close();render()
}
document.addEventListener('change',e=>{
 if(view!=='map'||box.open)return
 if(e.target.id==='testTime'&&e.target.value)nav.time=e.target.value
 else if(e.target.id==='bike')nav.bike=e.target.checked
 else if(e.target.name==='mode')nav.mode=e.target.value
 else return
 render()
})


function realMapPage(day,graph){
 const stays=nav.country?trip.stays.filter(s=>s.country.toLowerCase()===stay.country.toLowerCase()):[stay]
 const shown=stays.flatMap(s=>[...s.places,...s.hotels]).filter(located)
 const photos=album.photos.filter(p=>stays.some(s=>s.id===p.stay)&&located(p))
 mapData={shown,photos,day,graph,local:false}
 const j=mapData.journey=journeyInfo(day,shown)
 return `<div class="streetTools row wrap">
 ${btn('discover','Search','Buscar','','outline')}${btn('journeyOpen','Navigation','Ruta','','primary')}${btn('journeyLayer','Sparkles','Ideas','guide',nav.layer==='guide'?'primary':'outline')}${btn('journeyLayer','Toilet','Baños','wc',nav.layer==='wc'?'primary':'outline')}
 <div class="extraTools">${btn('cityView','Building2','Centro','','outline')}${btn('fitAll','Expand','Ver todo','','outline')}${btn('country','Map',nav.country?'Ver estancia':'Ver país','','outline')}${btn('gps','LocateFixed','Mi posición','','outline')}
 ${photos.length?btn('togglePhotos','Camera',(nav.hidePhotos?'Mostrar':'Ocultar')+' fotos · '+photos.length,'','outline'):''}
 ${hotels(stay,date||stay.start).length?btn('journeyHome','BedDouble','Regresar al hospedaje','','outline'):''}${graph?btn('simulation','Navigation','Simular ruta','','link'):''}</div></div>
 <div class="cityLayout"><section>${streetFrame()}<p class="caption">${j.caption}</p>${!j.query&&j.routes.some(r=>r.online)?osrmNote():''}</section><div class="sideFlow">${j.query?journeyPanel(j.query):''}${j.info}
 <aside class="card placeSide"><div class="row between"><h3>${date?fmt(date):'Lugares'} <small>${shown.length}</small></h3>${add('Lugar','place')}</div>
 ${shown.map((p,i)=>{
 const ix=day.stops.findIndex(st=>st.place===p.id)
 return btn('point',ix===-1?(p.type?kinds[p.type]:'BedDouble'):'',`${ix===-1?'':`<b class="indexSmall">${ix+1}</b>`}${esc(p.name)}`,i,'item')
 }).join('')||empty('Toca el mapa para guardar un lugar.')}
 </aside></div></div>`
}
function showDestinationMap(){
 const {shown,photos,day}=mapData
 const c=stayCentre(stay),centre=c&&lonLat(c),j=mapData.journey
 const visible=nav.hidePhotos?[]:photos
 const fit=nav.camera?[]:nav.fit?[...shown,...visible]:j.query?[j.query.a,j.query.b,...j.routes.flatMap(routePoints)].filter(located):date?day.stops.map(st=>find(stay.places,st.place)).filter(located):[]
 const first=[...shown,...visible][0]
 const pins=shown.map((p,i)=>{
  const ix=day.stops.findIndex(st=>st.place===p.id)
  return {...p,symbol:ix>=0?String(ix+1):icon(p.type?kinds[p.type]:'BedDouble',16),kind:'addressPin '+(ix>=0?'numbered':''),action:()=>mapAction('point',String(i))}
 })
 streetMap=openStreets({el:'streets',centre:nav.camera?.centre||centre||(first?lonLat(first):[2,40]),zoom:nav.camera?.zoom??(centre||first?(trip.flights?15.4:14.1):4),fit,photos:visible,pins:pins.concat(j.pins),geo:nav.gps,
 onMove:map=>{nav.camera={centre:map.getCenter().toArray(),zoom:map.getZoom()}},
 selectPoint:p=>{
  nav.pin=p
  modal('Punto en el mapa',`<p>${p.lat}, ${p.lon}</p><div class="row wrap">${btn('journeyStart','Navigation','Salir de aquí','','outline')}${btn('journeyFinish','MapPin','Llegar aquí','','outline')}${add('Guardar lugar','place')}${btn('photosAt','Camera','Añadir fotos aquí','','primary')}</div>`)
 }})
 drawJourney(streetMap,j.routes)
}
let overviewStreet
function tripPins(){
 return trip.stays.map((s,i)=>{
  const center=stayCentre(s),ll=center&&lonLat(center)
  const p=[...s.hotels,...s.places,...album.photos.filter(p=>p.stay===s.id)].find(located)
  if(!ll&&!p)return null
  const loc=ll||lonLat(p)
  return {lat:loc[1],lon:loc[0],name:s.name,marker:s.marker,symbol:String(i+1),kind:'addressPin numbered',action:()=>{
   stay=s;section='days';view='stay';date=null;box.close();render(true)
  }}
 }).filter(Boolean)
}
function renderRoute(map,list,compact=false){
 if(!map)return
 map.on('load',()=>{
  if(compact){
   map.scrollZoom.disable()
   map.setPaintProperty('region-cities','text-color',darkInterface()?'#abbdd0':'#79848b')
  }
  const paths=[]
  for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i]
   const curve=Array.from({length:41},(_,n)=>{
    const f=n/40
    return [a.lon+(b.lon-a.lon)*f,a.lat+(b.lat-a.lat)*f+(b.lon-a.lon)*.16*Math.sin(f*Math.PI)]
   })
   paths.push(curve)
  }
  if(!paths.length||list.length!==trip.stays.length)return
  map.addSource('trip-path',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:paths}}})
  map.addLayer({id:'flight-path',source:'trip-path',type:'line',maxzoom:9,paint:{'line-width':2.4,'line-color':darkInterface()?'#8bced8':'#25536a','line-dasharray':[2,2]}})
 })
}
function miniTripMap(){
 const pins=tripPins()
 if(!pins.length)return
 pins.forEach((p,i)=>{
  p.symbol+='<span class="cityTag '+(p.marker?.[0]??(i%2?'below':''))+'">'+esc(p.name)+'</span>'
 })
 streetMap=openStreets({el:'miniMap',fit:pins,pins})
 if(!streetMap){$('#miniMap').innerHTML=atlas(trip.stays);return}
 renderRoute(streetMap,pins,true)
}
function expandedTripMap(){
 const list=tripPins()
 const photos=album.photos.filter(located)
 if(!list.length&&!photos.length)return modal('Mapa del viaje',atlas(trip.stays)+empty('Guarda un lugar con coordenadas en cada destino para ver el mapa.'))
 modal('Mapa del viaje',streetFrame('overviewStreets')+`<div class="row wrap">${trip.stays.map((s,i)=>btn('stay','',`${i+1}. ${esc(s.name)}`,s.id,'link')).join('')}</div><p>Pulsa un número para abrir el destino o una foto para ampliarla.</p>`)
 box.classList.add('expanded')
 overviewStreet=openStreets({el:'overviewStreets',fit:[...list,...photos],pins:list,photos})
 renderRoute(overviewStreet,list)
 box.addEventListener('close',()=>{overviewStreet?.remove();overviewStreet=null;box.classList.remove('expanded')},{once:true})
}

