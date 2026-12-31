
'use strict'
const kmText=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1).replace('.',',')+' km'
const rideTime=s=>clock(Math.floor(s/60))
function rideDetails(r){
 return `<div class="railInfo"><strong>FGC · Horario programado</strong>
 ${r.start.minutes?`<p>A pie ${duration(r.start.minutes)} hasta ${esc(r.rides[0].from.name)}</p>`:''}
 ${r.rides.map((v,i)=>`<p>${i?'Transbordo':'Espera'} · ${duration(Math.ceil(v.wait/60))}</p>
 <strong>${esc(v.line)} → ${esc(v.head)}</strong>
 <p>${rideTime(v.departure)} ${esc(v.from.name)} → ${rideTime(v.arrival)} ${esc(v.to.name)}</p>`).join('')}
 ${r.end.minutes?`<p>A pie ${duration(r.end.minutes)} hasta el destino</p>`:''}</div>`
}
function drawJourney(map,routes){
 if(!map||!routes.length)return
 const features=[]
 function addLine(pts,color){
  if(pts?.length<2||!pts)return
  features.push({type:'Feature',properties:{color},geometry:{type:'LineString',coordinates:pts.map(lonLat)}})
 }
 function surface(v){addLine(v.points,v.mode==='Bici'?'#087455':'#1670ad')}
 for(const route of routes){
  if(route.rides){
   surface(route.start)
   for(const ride of route.rides)addLine(ride.points,'#963bbe')
   surface(route.end)
  }else surface(route)
 }
 map.on('load',()=>{
  if(!features.length)return
  map.addSource('legs',{type:'geojson',data:{type:'FeatureCollection',features}})
  for(const [name,color,width] of [['halo','#ffffff',8],['path',['get','color'],5]]){
   map.addLayer({id:'route-'+name,source:'legs',type:'line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-width':width,'line-color':color}})
  }
 })
}
function routePoints(r){return r.rides?[...r.start.points,...r.rides.flatMap(v=>v.points),...r.end.points]:r.points}
function journeyPoints(){
 const special=[nav.gps&&{...nav.gps,id:'GPS',name:'Mi posición'},nav.manual,nav.extra].filter(Boolean)
 const stations=regionOf(stayCentre(stay))==='bcn'?Object.entries(RumboData.fgc.stops).map(([id,p])=>({...p,id:'FGC'+id,name:'FGC · '+p.name})):[]
 return [...special,...stay.hotels,...stay.places,...stations].filter(located)
}
function journeyQuery(){
 const pts=journeyPoints()
 const d=date||stay.start
 const day=getDay(stay,d)
 const start=hotels(stay,d).at(-1)
 const next=day.stops.find(t=>!t.state)
 const a=find(pts,nav.origin)||find(pts,'GPS')||find(pts,day.from)||start||pts[0]
 const b=find(pts,nav.goal)||find(pts,next?.place)||pts.find(p=>p.id!==a?.id)
 const leave=mins(nav.time)
 const choices=nav.mode==='Más rápido'?modes.filter(m=>nav.bike||m!=='Bici'):[nav.mode]
 const answers=a&&b&&a.id!==b.id?choices.map(m=>actualRoute(a,b,m,d,leave)).filter(Boolean).sort((x,y)=>x.minutes-y.minutes):[]
 return {a,b,d,pts,leave,best:answers[0],answers,next}
}
function journeyPanel(q){
 const {a,b,d,pts,leave,best,answers,next}=q
 const options=pts.map(p=>[p.id,p.name])
 const message=!a||!b?'Elige dos lugares o marca dos puntos en el mapa.':a.id===b.id?'Elige un destino distinto del origen.':nav.mode===modes[2]?transitStatus(a,b,d):'Sin una ruta disponible en la red local para estos puntos y este medio.'
 return `<section class="journeyBox card"><div class="row between"><h3>Cómo llegar</h3>${btn('journeyEnd','X','','','','Cerrar ruta')}</div>
 ${select('routeFrom','Desde',a?.id,options)}
 ${select('routeTo','Hasta',b?.id,options)}
 ${pair(select('routeMode','Transporte',nav.mode,[...modes,'Más rápido']),field('routeClock','Salida · '+fmt(d),nav.time,'time'))}
 ${nav.mode==='Más rápido'?`<label class="check"><input type="checkbox" name="routeBike" ${nav.bike?'checked':''}>Incluir bicicleta</label>`:''}
 ${best?`<div class="journeyResult"><b>${duration(best.minutes)} · ${clock(leave+best.minutes)}</b><p>${best.mode} · Llegada estimada</p>
 ${best.rides?rideDetails(best):`<p>${kmText(best.metres)} · ${esc(best.roads.slice(0,4).join(' → ')||'Vía sin nombre')}</p>${best.access?`<p>Incluye ${kmText(best.access)} de acceso aproximado a la red.</p>`:''}`}
 ${answers.length>1?`<p>Alternativas · ${answers.slice(1).map(r=>r.mode+' '+duration(r.minutes)).join(' · ')}</p>`:''}
 ${nav.mode==='Más rápido'&&!answers.some(r=>r.rides)?`<p>${transitStatus(a,b,d)}</p>`:''}</div>`:warn(message)}
 ${best?.online?osrmNote():''}
 ${!best&&a&&b&&a.id!==b.id&&modes.slice(0,2).includes(nav.mode)?`<p>La consulta enviará ambos puntos a FOSSGIS, que registra las solicitudes.</p>${btn('journeyOnline','Globe','Calcular en línea','','outline')}${osrmNote()}`:''}
 ${a&&b?`<a class="external" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}&travelmode=${({'A pie':'walking',Bici:'bicycling'})[nav.mode]||'transit'}">Consultar en Google Maps ↗</a>`:''}
 ${next&&b?.id===next.place?`<div class="row wrap">${btn('journeyVisit','Check','Visitada','','primary')}${btn('journeySkip','ArrowRight','Saltar','','outline')}</div>`:''}
 </section>`
}
function journeyInfo(day,shown){
 const d=date||stay.start
 const plan=schedule(trip,stay,d,day)
 const idx=date&&!nav.country?plan.segments:[]
 const query=nav.routing?journeyQuery():null
 const routes=query?(query.best?[query.best]:[]):idx.map(s=>s.route).filter(Boolean)
 const pins=[]
 let info=''
 const center=nav.gps||nav.camera&&{lon:nav.camera.centre[0],lat:nav.camera.centre[1]}||stayCentre(stay)
 if(nav.layer){
  const nearby=nav.layer==='wc'?spotSearch(stay,'','Baño',center):curated(center)
  const isWC=nav.layer==='wc'
  const viewBox=nav.visible
  const local=viewBox?nearby.filter(p=>p.lon>=viewBox[0]&&p.lon<=viewBox[2]&&p.lat>=viewBox[1]&&p.lat<=viewBox[3]):nearby
  const list=local.length?local:nearby
  list.forEach(p=>{
   pins.push({...p,symbol:isWC?'WC':icon(kinds[p.type],16),kind:'addressPin '+(isWC?'toiletPin':'guidePin'),action:()=>spotDetail(p)})
  })
  mapData.nearby=list
  info=`<div class="card nearby"><h3>${isWC?'Baños gratuitos':'Recomendaciones'}</h3><p>${isWC?'Acceso público y precio cero confirmados en OSM.':nearby.some(p=>p.guide)?'Selección de guías. Consulta las reseñas en cada ficha.':'Museos, parques y atracciones cercanos según OpenStreetMap.'}</p>
  ${btn('journeyRefresh','RefreshCw','Buscar en esta zona','','link')}
  ${!local.length&&nearby.length&&viewBox?'<p>Fuera del encuadre</p>':''}
  ${list.slice(0,8).map((p,i)=>`<button data-a="journeySpot" data-id="${i}" class="item"><div><strong>${esc(p.name)}</strong><p>${kmText(p.dist)} · ${esc(p.guide||hoursInText(p.hours)||'Horario desconocido')}</p></div>${icon('ChevronRight')}</button>`).join('')||empty('Sin datos confirmados en esta zona.')}</div>`
 }
 if(query)for(const p of [query.a,query.b])if(p&&!shown.some(q=>q.id===p.id)&&p.id!=='GPS')pins.push({...p,symbol:p===query.a?'A':'B',kind:'addressPin numbered'})
 const caption=query?'Ruta aproximada · Azul a pie, verde en bici y morado en tren.':idx.length?`Trayectos por calles o tren con trazado disponible · ${routes.length} de ${idx.length}.`:'Toca el mapa para guardar un lugar, añadir fotos o elegir un extremo de la ruta.'
 return {query,routes,pins,info,caption}
}
function spotDetail(p){
 nav.suggestion=p
 const n=stay.places.find(q=>fold(q.name)===fold(p.name)&&metres(q,p)<300)
 const related=n&&assigned(stay,n.id)
 modal(p.name,`${guideCard(p)}<p>${p.lat}, ${p.lon}</p>${related?`<p>En el plan del ${fmt(related)}</p>`:''}<div class="row wrap">${btn('journeySave','Bookmark',n?'Ver lugar guardado':'Guardar lugar','','outline')}${btn('journeyThere','Navigation','Cómo llegar','','primary')}</div>`)
}
function journeyAction(a,key){
 const j=mapData.journey
 switch(a){
 case 'journeyOnline':return requestPath(j.query)
 case 'journeyOpen':nav.routing=true;nav.layer='';break
 case 'journeyEnd':nav.routing=false;nav.origin=nav.goal=null;break
 case 'journeyHome':{
  const home=hotels(stay,date||stay.start).at(-1)
  if(!home)return toast('Añade un hospedaje para esa fecha.')
  nav.origin=nav.gps?'GPS':nav.origin||stay.places.find(p=>p.id!==home.id)?.id
  nav.goal=home.id;nav.mode='Más rápido';nav.routing=true
  break
 }
 case 'journeyStart':case 'journeyFinish':
  if(a==='journeyStart'){nav.manual={...nav.pin,id:'pointA',name:'Punto de partida'};nav.origin='pointA'}
  else{nav.extra={...nav.pin,id:'pointB',name:'Punto de llegada'};nav.goal='pointB'}
  nav.pin=null;nav.routing=true;break
 case 'journeyThere':
  nav.extra={...nav.suggestion,id:'suggestion'};nav.goal='suggestion';nav.routing=true;break
 case 'journeyTo':nav.goal=key;nav.routing=true;break
 case 'journeyLayer':
  nav.layer=nav.layer===key?'':key;nav.visible=null
  return done()
 case 'journeyRefresh':{
  const bounds=streetMap.getBounds()
  nav.visible=[bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()]
  return done()
 }
 case 'journeySpot':return spotDetail(mapData.nearby[+key])
 case 'journeySave':return chooseSpot(nav.suggestion)
 case 'journeyVisit':case 'journeySkip':{
  const q=j.query
  q.next.state=a==='journeyVisit'?'Visitada':'Omitida'
  if(a==='journeyVisit')nav.origin=q.b.id
  nav.goal=null
  if(!mapData.day.stops.some(t=>!t.state))nav.routing=false
  save()
  break
 }
 }
 box.close();nav.camera=null;nav.fit=false;render()
}
document.addEventListener('change',e=>{
 if(view!=='map'||box.open||photoDialog().open)return
 const key={routeTo:'goal',routeFrom:'origin',routeMode:'mode',routeClock:'time',routeBike:'bike'}[e.target.name]
 if(!key)return
 nav[key]=key==='bike'?e.target.checked:e.target.value||nav.time
 nav.camera=null;render()
})


let lastOnlineRoute=0
function osrmNote(){
 return '<p class="credit">Ruta OSRM · FOSSGIS · © OpenStreetMap · <a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/fixthemap">Corregir mapa</a></p>'
}
async function requestPath(q){
 const a=q.a,b=q.b,mode=nav.mode
 if(!navigator.onLine)return toast('Para esta ruta hace falta internet.')
 if(Date.now()-lastOnlineRoute<1500)return toast('Espera un momento antes de consultar otra ruta.')
 const endpoint=mode==='Bici'?'bike':'foot'
 const coords=[a,b].map(p=>[p.lon.toFixed(6),p.lat.toFixed(6)].join(',')).join(';')
 const button=document.querySelector('[data-a=journeyOnline]')
 button.disabled=true;button.textContent='Consultando ruta…'
 lastOnlineRoute=Date.now()
 try{
  const url=`https://routing.openstreetmap.de/routed-${endpoint}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`
  const response=await fetch(url,{signal:AbortSignal.timeout(15000)})
  if(response.status===429)throw Error('quota')
  if(!response.ok)throw Error()
  const data=await response.json(),r=data.routes[0]
  const points=r.geometry.coordinates.map(([lon,lat])=>({lon,lat}))
  if(!points.length||!points.every(located)||data.waypoints.some(p=>p.distance>180))throw Error()
  const result={mode,metres:Math.round(r.distance),minutes:Math.ceil(r.duration/60),online:true,points,roads:r.legs.flatMap(l=>l.steps.map(t=>t.name)).filter(Boolean)}
  directionsMemo.set([a.lat,a.lon,b.lat,b.lon,mode].join('|'),result)
  if(view==='map'&&mapData.journey?.query===q){nav.camera=null;render()}
 }catch(e){
  if(button.isConnected){button.disabled=false;button.textContent='Volver a consultar'}
  toast(e.message==='quota'?'Límite de OSRM alcanzado. Se conserva el itinerario.':'No se obtuvo un camino para estos puntos.')
 }
}

