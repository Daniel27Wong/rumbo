
'use strict'
const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icon=(n,size=19)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`
const btn=(a,n,label='',key='',cls='',title='')=>`<button type="button" class="${cls} ${label?'':'only'}" data-a="${a}" data-id="${esc(key)}" ${title?`aria-label="${esc(title)}" title="${esc(title)}"`:''}>${n?icon(n):''}${label}</button>`
const add=(label,a,key='')=>btn(a,'Plus',label,key,'link')
const warn=t=>`<p class="warn">${icon('TriangleAlert',17)}${esc(t)}</p>`
const empty=t=>`<p class="empty">${t}</p>`
const nText=(n,one,many)=>n+' '+(n===1?one:many)
const fmt=(d,opt={day:'numeric',month:'short'})=>new Date(d+'T12:00:00').toLocaleDateString('es-ES',opt).replaceAll('.','')
const span=(s,year=false)=>`${s.start===s.end?'':(s.start.slice(0,7)===s.end.slice(0,7)?Number(s.start.slice(-2)):fmt(s.start))+' – '}${fmt(s.end)}${year?' '+s.end.slice(0,4):''}`
const kinds={'Atracción':'Camera','Restaurante':'Utensils','Museo':'Landmark','Parque':'Trees','Paseo':'Footprints','Terminal':'TrainFront','Baño':'Toilet','Otro':'MapPin'}
const transport={Vuelo:'Plane',Tren:'TrainFront',Bus:'Bus','A pie':'Footprints',Bici:'Bike','Transporte público':'Bus'}
const storageKey='rumbo.v1'
const native=window.webkit?.messageHandlers?.save
const personalBuild=false
let db,blocked=false
try{
 const cached=native?window.initialTrips:localStorage.getItem(storageKey)
 db=cached?JSON.parse(cached):{trips:personalBuild&&!portable?[demo()]:[]}
 if(!Array.isArray(db.trips)||window.loadError)throw Error()
}catch{blocked=true;db={trips:[]}}

let trip=find(db.trips,db.active)||db.trips[0],stay,date,view=preferences.start==='home'||!db.trips.length?'home':'overview',section='days',draft,nav={}
function save(){
 if(blocked)return
 db.active=trip?.id
 try{
  const json=JSON.stringify(db)
  if(native)native.postMessage(json)
  else localStorage.setItem(storageKey,json)
 }catch{saveFailed()}
}
function saveFailed(){blocked=true;$('#problem').hidden=false}
if(blocked)saveFailed()
else save()
const box=$('dialog')
function modal(title,body,form='',label='Guardar'){
 box.innerHTML=`<div class="row between"><h2>${esc(title)}</h2>${btn('close','X','','','','Cerrar')}</div><form data-form="${form}">${body}<p class="warn" hidden id="error"></p>${form?`<button type="submit" class="primary wide">${label}</button>`:''}</form>`
 if(!box.open)box.showModal()
 box.scrollTop=0
}
let timer
function toast(msg){
 $('#toast').textContent=msg;$('#toast').hidden=false
 clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3100)
}
const poster=name=>window.rumboPosters?.[name]||name+'.jpg'
function stayArt(s){
 const city=s.name.trim().toLowerCase()
 if(city==='xàtiva')return 'xativa'
 if(portable&&!window.rumboPosters[city])return 'cover'
 return ['barcelona','roma','lisboa','praga','budapest','viena','valencia'].includes(city)?city:'cover'
}
function transferCard(s,next){
 const t=trip.transfers.find(t=>t.from===s.id&&t.to===next.id)
 if(!t&&trip.flights)return `<div class="connection pendingTransfer">${btn('transfer','Route','<strong>'+fmt(s.end)+'</strong> · Traslado por confirmar '+icon('Pencil',13),s.id)}</div>`
 if(!t)return `<div class="connection">${add('Añadir traslado','transfer',s.id)}</div>`
 return `<div class="connection"><button data-a="editTransfer" data-id="${t.id}">${icon(transport[t.mode],17)}<strong>${t.mode}</strong><i></i>${fmt(t.departure.slice(0,10))}<i></i>${localHour(t.departure.slice(11))} ${icon('ArrowRight',14)} ${localHour(t.arrival.slice(11))} ${review(trip,t)?'· Revisar':icon('Pencil',14)}</button></div>`
}
function header(){
 const ss=trip.stays,first=ss[0]
 const period=tripPeriod(trip)
 const days=first?Math.max(1,1+(Date.parse(period.end)-Date.parse(period.start))/86400000):0
 const countries=new Set(ss.map(s=>s.country.trim().toLowerCase())).size
 return `<div class="hero journeyHero">${landscape()}<div class="intro">
 <div class="badge">${icon(trip.demo?'Compass':'Luggage',15)}${trip.demo?'Viaje de demostración':'Mi viaje'}</div>
 <div class="title"><h1>${esc(trip.name)}</h1>${btn('editTrip','Pencil','','','edit','Editar viaje')}</div>
 ${first?`<div class="meta">${icon('CalendarDays')} ${span(period,true)} <i></i>${nText(days,'día','días')}<i></i>${nText(countries,'país','países')}</div>`:'<p>Añade tu primer destino para empezar.</p>'}</div></div>
 <div class="tabs">${[['overview','MapPin','Destinos'],['itinerary','CalendarDays','Itinerario'],['places','Bookmark','Lugares'],['photos','Camera','Fotos']].map(([key,ic,t])=>btn('view',ic,t,key,view===key?'active':'')).join('')}
 ${btn('download','Download',`<span>Descargar viaje</span>`,'','outline download','Descargar viaje')}</div>`
}
function overview(){
 const ss=trip.stays
 const invalid=trip.transfers.filter(t=>review(trip,t))
 const tickets=trip.flights?`<div class="tickets">${flightSummary(0)}${flightSummary(2)}</div>`:''
 return tickets+`<div class="columns"><section><div class="row between heading"><h2>Destinos <small>${ss.length}</small></h2>${add('Añadir destino','newStay')}</div>
 ${invalid.map(t=>btn('editTransfer','TriangleAlert',`Revisar ${t.mode.toLowerCase()} del ${fmt(t.departure.slice(0,10))}`,t.id,'warn')).join('')}
 ${ss.length?ss.map((s,i)=>`<div class="destination">
 <button data-a="stay" data-id="${s.id}" class="dest card">
 <img src="${poster(stayArt(s))}" alt=""><div class="copy"><h3>${esc(s.name)}</h3><div class="country">${esc(s.country)}</div>
 <div class="sub">${icon('CalendarDays',16)}${span(s)}<i></i>${trip.flights?icon('BedDouble',16)+stayNights(s):icon('MapPin',16)+nText(s.places.length,'lugar','lugares')}</div></div>${icon('ChevronRight',22)}</button>
 <span class="index">${i+1}</span>
 ${btn('editStay','Ellipsis','',s.id,'options','Editar u ordenar '+s.name)}
 </div>${ss[i+1]?transferCard(s,ss[i+1]):''}`).join(''):empty('Aún no hay destinos en este viaje.')}</section>
 <aside><div class="card overviewMap"><div class="row between"><h2>Mapa del viaje</h2>${btn('atlas','Maximize2','','','outline','Ampliar mapa')}</div>
 ${ss.length?(tripPins().length?streetFrame('miniMap'):atlas(ss)):empty('Aquí verás la ruta al añadir destinos.')}
 <div class="legend">${icon('Route',18)}${nText(ss.length,'destino','destinos')}<i></i>${trip.flights?nText(ss.reduce((total,s)=>total+dates(s).length-1,0),'noche','noches'):nText(trip.transfers.length,'traslado','traslados')}<i></i>${nText(ss.reduce((n,s)=>n+s.places.length,0),'lugar','lugares')}</div></div>
 <button data-a="download" class="card offline">${icon(trip.pack?'CircleCheck':'CloudDownload',25)}<div><strong>Sin conexión</strong><p id="downloadSummary">Tu itinerario se guarda en este dispositivo.</p></div>${icon('ChevronRight')}</button></aside></div>`
}
function render(top=false){
 closeStreetMap()
 topBar()
 if(view==='settings'||view==='home'||!trip){
  $('#app').innerHTML=view==='settings'?preferencesPage():homePage()
  if(top)window.scrollTo(0,0)
  return
 }
 albumInit()
 let html
 if(view==='stay'||view==='day'||view==='map'){
  html=btn('back','ChevronLeft',esc(view==='stay'?trip.name:stay.name),'','link back')+
  `<div class="row between"><h1>${esc(view==='day'?fmt(date,{weekday:'long',day:'numeric',month:'long'}):view==='map'?'Mapa de '+stay.name:stay.name)}</h1>
  ${view==='stay'?btn('editStay','Pencil','',''+stay.id,'outline','Editar destino'):view==='day'?btn('daySettings','Settings2','Ajustes','','outline'):''}</div>
  <p class="subtitle">${esc(stay.country)} · ${span(stay,true)}${trip.demo?' · Datos de prueba':''}</p>`
  html+=view==='stay'?stayPage():view==='day'?dayPage():mapPage()
 }else html=header()+(view==='overview'?overview():view==='photos'?albumPage():itineraryFlight(0)+(trip.stays.map(s=>`<section class="card block"><div class="row between"><button class="jump" data-a="stay" data-id="${s.id}"><h2>${esc(s.name)}</h2>${icon('ChevronRight')}</button>${view==='places'?add('Lugar','placeFor',s.id):btn('autoFor','Sparkles','Automático',s.id,'link')}</div>${view==='places'?placeList(s):lodgingRow(s)+daysList(s)}</section>`).join('')||empty('Añade un destino para empezar.'))+itineraryFlight(2))
 $('#app').innerHTML=html
 if($('#miniMap'))miniTripMap()
 if($('#downloadSummary'))refreshDownloads()
 if($('#streets')){if(view==='map')showDestinationMap();else showPhotoMap()}
 if(top)window.scrollTo(0,0)
}
function daysList(s){
 return dates(s).map(d=>{
  const day=getDay(s,d),sched=schedule(trip,s,d,day)
  return `<button class="item" data-a="day" data-id="${s.id}|${d}"><span class="daynum">${d.slice(-2)}</span><div><strong>${fmt(d,{weekday:'long',month:'long',day:'numeric'})}</strong><p>${nText(day.stops.length,'parada','paradas')}${travelLabel(sched.context,s)} ${sched.outgoing?' · Salida '+localHour(sched.outgoing.departure.slice(11)):''}${sched.incoming?' · Llegada '+localHour(sched.incoming.arrival.slice(11)):''}</p></div>${sched.issues.length?icon('TriangleAlert'):''}${icon('ChevronRight')}</button>`
 }).join('')
}
function placeList(s){
 return s.places.map(p=>{
  const d=assigned(s,p.id)
  return `<button class="item" data-a="place" data-id="${s.id}|${p.id}">${icon(kinds[p.type])}<div><strong>${esc(p.name)}</strong><p>${d?fmt(d):p.type==='Terminal'?'Terminal':'Sin asignar'} · ${duration(p.minutes)} ${p.rating?' · ★ '+esc(p.rating)+'/5':''} ${p.fixed?' · Reserva '+localHour(p.fixed):''}</p></div>${icon('ChevronRight')}</button>`
 }).join('')||empty('Guarda un lugar con su nombre y coordenadas.')
}
function stayPage(){
 const tabs=`<div class="tabs">${[['days','CalendarDays','Días'],['list','Bookmark','Lugares'],['hotels','BedDouble','Hospedaje'],['photos','Camera','Fotos']].map(([k,n,l])=>btn('section',n,l,k,k===section?'active':'')).join('')}${btn('map','Map','Mapa','','outline download')}</div>`
 if(section==='photos')return tabs+albumPage()
 return tabs+`<section class="card block"><div class="row between"><h2>${{days:'Itinerario',hotels:'Hospedaje',list:'Lugares'}[section]}</h2>
 ${section==='days'?btn('auto','Sparkles','Automático','','link'):section==='list'?add('Lugar','place'):add('Hospedaje','hotel')}</div>
 ${section==='list'?btn('discover','Search','Explorar lugares','','outline'):''}${section==='days'?lodgingRow(stay)+daysList(stay):section==='list'?placeList(stay):stay.hotels.map(h=>`<button data-a="hotel" data-id="${h.id}" class="item">${icon('BedDouble')}<div><strong>${esc(h.name)}</strong><p>${span(h)} · ${localHour(h.checkin)||'—'} / ${localHour(h.checkout)||'—'}</p></div>${icon('Pencil')}</button>`).join('')||empty('Añade el hospedaje de esta estancia.')}</section>`
}
const leg=(m,mode,seg)=>m?`<div class="leg">${icon(transport[mode],16)}${mode} · ${duration(m)}${seg?.route?.metres?' · '+kmText(seg.route.metres):seg?.route?.rides?' · FGC':' · Por distancia'}</div>${seg?.route?.rides?rideDetails(seg.route):''}`:''
function dayPage(){
 const day=getDay(stay,date),r=schedule(trip,stay,date,day)
 const point=(p,t)=>p?`<div class="point">${icon(p.type?'MapPin':'BedDouble')} ${esc(p.name)} <strong>${clock(t)}</strong></div>`:''
 const tx=t=>t?`<button class="item" data-a="editTransfer" data-id="${t.id}">${icon(transport[t.mode])}<div><strong>${t.mode} · ${esc(find(trip.stays,t.from).name)} → ${esc(find(trip.stays,t.to).name)}</strong><p>${localHour(t.departure.slice(11))} – ${localHour(t.arrival.slice(11))} · Horas locales</p></div>${icon('Pencil')}</button>`:''
 return `<div class="row wrap toolbar">${btn('assign','Plus','Manual','','primary')}${btn('auto','Sparkles','Automático','','outline')}${btn('sort','ListOrdered','Sugerir orden','','outline')}${btn('map','Navigation','Recorrido','','outline')}${btn('discover','Search','Explorar','','outline')}</div>
 <section class="block card"><div class="row between"><h2>${localHour(day.start)} – ${localHour(day.end)}</h2><strong>${day.priority}</strong></div>
 <p>${duration(r.visits)} en visitas · ${duration(r.travel)} en traslados urbanos · Estimaciones aproximadas</p>
 ${travelActions(r.context)}${r.issues.map(warn).join('')}${r.segments.some(x=>x.route?.online)?osrmNote():''}${r.segments.some(x=>!x.route)?'<p class="fallbackInfo">Hay tramos sin red u horario. Se estiman por distancia, sin conexión verificada.</p>':''}${tx(r.incoming)}${point(r.start,r.begin)}
 ${day.stops.map((st,i)=>{
 const row=r.rows.find(x=>x.stop===st),p=find(stay.places,st.place)
 return `${row?leg(row.leg,row.mode,r.segments.find(g=>g.to===p)):''}<div class="stop"><button data-a="stop" data-id="${i}"><strong>${i+1}. ${esc(p.name)}</strong><p>${row?`${clock(row.arrival)} → ${clock(row.leave)} · ${duration(st.minutes??p.minutes)}`:''} ${st.state}</p><p>${p.fixed?'Reserva '+localHour(p.fixed)+' · ':''}${p.open||p.close?(localHour(p.open)||'?')+' – '+(localHour(p.close)||'?'):'Horario desconocido'}</p></button>${arrows(i,day.stops.length,'shiftStop')}${btn('stop','Pencil','',i,'','Ajustar parada')}</div>`
 }).join('')||empty('Elige paradas con Manual o prueba una propuesta automática.')}
 ${leg(r.last,day.mode,r.segments.findLast(g=>g.to===r.finish))}${point(r.finish,r.time-r.extra)}${leg(r.extra,day.mode,r.segments.at(-1))}${r.extra?point(r.terminal,r.time):''}
 ${r.outgoing?`<p>Hora límite en la terminal · ${clock(r.deadline)} (${r.outgoing.margin} min antes)</p>${r.terminal?`<p>Sal a más tardar a las ${clock(r.deadline-(r.extra||r.last))} desde el punto anterior.</p>`:warn('Falta vincular la terminal de salida. El tiempo hasta allí queda pendiente.')}`:''}${tx(r.outgoing)}
 </section><section class="card block"><div class="row between"><h2>Sin asignar</h2>${add('Lugar','place')}</div>${unassigned(stay).map(p=>`<button class="item" data-a="assignOne" data-id="${p.id}">${icon('Plus')}${esc(p.name)}</button>`).join('')||empty('No quedan visitas pendientes.')}</section>`
}
function unassigned(s){return s.places.filter(p=>p.type!=='Terminal'&&!assigned(s,p.id))}
function arrows(i,n,a){return (i>0?btn(a,'ArrowUp','',i+'|-1','','Subir'):'')+(i<n-1?btn(a,'ArrowDown','',i+'|1','','Bajar'):'')}


const field=(name,label,val='',type='text',attrs='required')=>{
 const input=`<input name="${name}" type="${type}" value="${esc(val)}" ${attrs}>`
 const control=type==='time'||type==='datetime-local'
  ?`<span class="timeBox">${input}<span class="timeFace" aria-hidden="true">${esc(timeFace(val))}</span></span>`:input
 return `<label>${label}${control}</label>`
}
const select=(name,label,val,options)=>`<label>${label}<select name="${name}">${options.map(o=>{
 const [key,t]=Array.isArray(o)?o:[o,o]
 return `<option value="${esc(key)}" ${key===val?'selected':''}>${esc(t)}</option>`
}).join('')}</select></label>`
const pair=(a,b)=>`<div class="pair">${a+b}</div>`
const range=(s,attrs='required')=>pair(field('start','Desde',s.start,'date',attrs),field('end','Hasta',s.end,'date',attrs))
const coords=p=>pair(field('lat','Latitud',p.lat,'number','required min="-90" max="90" step="any"'),field('lon','Longitud',p.lon,'number','required min="-180" max="180" step="any"'))
const optionalTime=(key,label,p)=>field(key,label,p[key],'time','')
const notes=p=>field('note','Notas',p.note,'text','')
let editing,fromStay,toStay
function stayEditor(key){
 editing=find(trip.stays,key)
 const s=editing||{start:trip.stays.at(-1)?.end}
 const i=trip.stays.indexOf(s)
 modal(editing?'Editar destino':'Añadir destino',searchBox('city')+'<div id="selection"></div>'+field('name','Ciudad o zona',s.name)+field('country','País',s.country)+range(s)+(editing?`<p>Al cambiar la fecha inicial, los días y hospedajes se desplazan con ella. Si acortas la estancia, las visitas de los días retirados quedan sin asignar.</p><div class="row">Posición ${i+1} ${arrows(i,trip.stays.length,'shiftStay')}</div>`:''),'stay')
}
function placeEditor(key){
 const [s,k]=key.split('|')
 if(s)stay=find(trip.stays,s)
 editing=find(stay.places,k)
 const p=editing||{minutes:60,...nav.pin}
 nav.pin=null
 modal(editing?'Editar lugar':'Añadir lugar',searchBox('poi')+'<div id="selection">'+(p.source&&p.source!=='Personal'&&p.source!=='Demo'?guideCard(p):'')+'</div>'+field('name','Nombre',p.name)+coords(p)+pair(select('type','Tipo',p.type,Object.keys(kinds)),field('minutes','Visita (min)',p.minutes,'number','min="0" max="1440" required'))+
 pair(optionalTime('open','Apertura',p),optionalTime('close','Cierre',p))+pair(optionalTime('fixed','Reserva fija',p),select('date','Día',assigned(stay,p.id)||'', [['','Sin asignar'],...dates(stay).map(d=>[d,fmt(d)])]))+notes(p)+select('rating','Mi valoración',p.rating||'',[['','Sin valorar'],...['1','2','3','4','5'].map(n=>[n,'★'.repeat(+n)+' · '+n+'/5'])])+(p.source?`<p>Fuente · ${esc(p.source)}</p>`:''),'place')
}
const pointOptions=s=>s.places.map(p=>[p.id,p.name])
function transferEditor(key,existing){
 editing=existing?find(trip.transfers,key):null
 fromStay=find(trip.stays,editing?.from||key)
 toStay=editing?find(trip.stays,editing.to):trip.stays[trip.stays.indexOf(fromStay)+1]
 const t=editing||(trip.flights?{departure:fromStay.end,arrival:toStay.start,margin:'',mode:''}:{departure:fromStay.end+'T10:00',arrival:toStay.start+'T12:00',margin:60})
 const timing=(key,label)=>trip.flights?pair(field(key+'Date',label,t[key].slice(0,10),'date'),field(key+'Time','Hora local',t[key].slice(11),'time')):field(key,label,t[key],'datetime-local')
 const url='https://www.google.com/maps/dir/?api=1&travelmode=transit&origin='+encodeURIComponent(fromStay.name+', '+fromStay.country)+'&destination='+encodeURIComponent(toStay.name+', '+toStay.country)
 modal('Registrar traslado',`<p>${esc(fromStay.name)} → ${esc(toStay.name)} · Horas locales</p><a target="_blank" rel="noopener noreferrer" href="${esc(url)}">Consultar transporte en Google Maps ↗</a>`+
 pair(select('mode','Medio',t.mode,trip.flights?[['','Elegir…'],'Vuelo','Tren','Bus','Transporte público']:['Vuelo','Tren','Bus']),field('margin','Margen (min)',t.margin,'number','min="0" max="1440" required'))+
 select('origin','Punto de salida',t.origin,[['','Sin vincular'],...pointOptions(fromStay)])+timing('departure','Salida')+
 select('target','Punto de llegada',t.target,[['','Sin vincular'],...pointOptions(toStay)])+timing('arrival','Llegada')+notes(t)+(editing?btn('removeTransfer','Trash2','Quitar traslado','','link'):'')+'<p>Guarda las terminales como lugares en cada destino para incluir sus trayectos.</p>','transfer')
}
function showDraft(){
 modal('Revisar propuesta',Object.entries(draft.days).map(([d,day])=>{
 const sched=schedule(trip,stay,d,day)
 return `<h3>${fmt(d)} · ${day.priority}</h3>`+day.stops.map((st,i)=>`<div class="item"><div>${esc(find(stay.places,st.place).name)}<p>${st.state==='Omitida'?'Omitida':clock(sched.rows.find(r=>r.stop===st).enter)}</p></div>${arrows(i,day.stops.length,'draft'+d)}${Object.keys(draft.days).length>1?btn('reschedule','CalendarDays','',d+'|'+i,'','Cambiar día'):''}${btn('exclude','Minus','',d+'|'+i,'','Dejar pendiente')}</div>`).join('')+sched.issues.map(warn).join('')
 }).join('')+(draft.pending.length?'<h3>Pendientes</h3>'+draft.pending.map(({p,reason})=>warn(p.name+' · '+reason)).join(''):'')+'<p>Las horas son orientativas. Solo se modifican los días incluidos al aplicar la propuesta.</p>','apply','Aplicar propuesta')
}
function choose(auto){
 const options=unassigned(stay)
 if(!options.length)return modal('Sin lugares pendientes','<p>Guarda más lugares para planificar visitas.</p>'+add('Lugar','place'))
 modal(auto?'Planificación automática':'Elegir paradas',(auto?'<p>Distribuye los lugares seleccionados entre los días de esta estancia. Se conservan las visitas que ya asignaste.</p>':'')+options.map(p=>`<label class="check"><input type="checkbox" name="selected" value="${p.id}" ${auto?'checked':''}>${esc(p.name)} · ${duration(p.minutes)}</label>`).join(''),auto?'propose':'assign',auto?'Ver propuesta':'Añadir al día')
}
function tripList(){
 modal('Mis viajes',db.trips.map(t=>`<button data-a="trip" data-id="${t.id}" class="item"><img src="${poster('cover')}" alt=""><div><strong>${esc(t.name)}</strong><p>${nText(t.stays.length,'destino','destinos')}${t.demo?' · Demostración':''}</p></div>${icon(t===trip?'Check':'ChevronRight')}</button>`).join('')+add('Nuevo viaje','newTrip')+backupMenu())
}
function download(){
 refreshDownloads()
 const available=trip.stays.some(s=>s.name.trim().toLowerCase()==='barcelona')
 modal('Usar sin internet',`${hosted?'<div id="pwaDetails" class="appInstall">'+installMessage()+'</div>':''}<h3>Itinerario local</h3><p>${portable?'Esta copia incluye el itinerario, los mapas y las rutas de los seis centros. Abre siempre la misma copia para conservar tus cambios. Guarda también los originales de tus fotos.':'Los viajes, lugares y cambios se guardan en este dispositivo. Cada navegador y la app de inicio tienen su propio almacenamiento.'}</p>
 ${btn('deviceCheck','ListChecks','Comprobar dispositivo','','outline')}${offlinePanel()}
 ${available?`<h3>Simulación opcional · Barcelona</h3><p>Red y plano ficticios para caminar y pedalear, dos baños de prueba y horarios simulados del 9 al 12 de junio de 2027. Paquete incluido de ${Math.ceil(JSON.stringify(fixture()).length/1024)} KB.</p>
 ${trip.pack?'<p>✓ Paquete preparado</p>'+ (trip.stays.some(s=>s.name.trim().toLowerCase()==='barcelona'&&(!valid(s.start)||!valid(s.end)))?warn('Las fechas de la estancia exceden la vigencia del horario de prueba.'):''):btn('prepare','Download','Preparar datos de prueba','','primary')}`:''}
 `)
}
function done(msg='',top=false){
 box.close();save();render(top);if(msg&&!blocked)toast(msg)
}
function fail(message){$('#error').textContent=message;$('#error').hidden=false}
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='photoForm')return submitPhotos(e.target)
 const form=e.target.dataset.form,fd=new FormData(e.target),data=Object.fromEntries(fd)
 for(const key in data)if(typeof data[key]==='string')data[key]=data[key].trim()
 if(('name'in data&&!data.name)||('country'in data&&!data.country))return fail('Completa los campos de texto.')
 if(data.start&&data.start>data.end)return fail('El final debe ser posterior o igual al inicio.')
 for(const k of ['lat','lon','minutes','margin'])if(k in data)data[k]=Number(data[k])
 applyDiscovery(e.target,data)
 switch(form){
 case 'newTrip':
  trip={id:id(),...data,stays:[],transfers:[]};db.trips.push(trip);view='overview';break
 case 'editTrip':Object.assign(trip,data);break
 case 'stay':
  if(editing){if(!data.source&&(editing.name!==data.name||editing.country!==data.country)){delete editing.lat;delete editing.lon;delete editing.source}setDates(editing,data.start,data.end);Object.assign(editing,data)}
  else trip.stays.push({id:id(),...data,days:{},hotels:[],places:[]})
  break
 case 'hotel':
  if(editing)Object.assign(editing,data)
  else stay.hotels.push({id:id(),...data})
  break
 case 'place':{
  const selected=data.date;delete data.date
  const p=editing||{id:id(),source:'Personal'}
  if(!editing)stay.places.push(p)
  Object.assign(p,data)
  const old=assigned(stay,p.id)
  if(old!==selected){
   if(old)stay.days[old].stops=stay.days[old].stops.filter(st=>st.place!==p.id)
   if(selected)getDay(stay,selected).stops.push({place:p.id,state:''})
  }
  break
 }
 case 'flight':return updateFlight(data)
 case 'airport':Object.assign(editing,data);break
 case 'transfer':
  if(trip.flights){
   if(!data.mode)return fail('Elige el medio de transporte.')
   for(const k of ['departure','arrival']){
    data[k]=data[k+'Date']+'T'+data[k+'Time']
    delete data[k+'Date'];delete data[k+'Time']
   }
   if(data.arrival<=data.departure)return fail('Revisa la hora de llegada.')
  }
  if(data.arrival.slice(0,10)<data.departure.slice(0,10))return fail('Revisa las fechas del traslado.')
  if(editing)Object.assign(editing,data)
  else trip.transfers.push({...data,from:fromStay.id,to:toStay.id,id:id()})
  break
 case 'daySettings':Object.assign(getDay(stay,date),data);break
 case 'stop':Object.assign(editing,data);break
 case 'assign':case 'propose':{
  const keys=fd.getAll('selected')
  if(!keys.length)return fail('Selecciona algún lugar.')
  if(form==='propose'){draft=propose(trip,stay,keys,dates(stay));return showDraft()}
  getDay(stay,date).stops.push(...keys.map(place=>({place,state:''})));break
 }
 case 'apply':Object.assign(stay.days,draft.days);break
 default:return
 }
 done('Guardado',form==='newTrip')
})
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-a]')
 if(!button)return
 e.preventDefault()
 const {a,id:key=''}=button.dataset,[k,v]=key.split('|')
 if(a.startsWith('discover'))return discoverAction(a,key)
 if(a.startsWith('journey'))return journeyAction(a,key)
 if(a.startsWith('offline'))return offlineAction(a,key)
 if(a.startsWith('photos'))return photoAction(a,key)
 if(a.startsWith('draft')){move(draft.days[a.slice(5)].stops,+k,+v);return showDraft()}
 switch(a){
 case 'close':return box.close()
 case 'home':view='home';break
 case 'settings':return openPreferences()
 case 'exitSettings':return returnFromPreferences()
 case 'preference':return choosePreference(k,v,button)
 case 'tripList':return tripList()
 case 'importTrip':return chooseTravelFile()
 case 'confirmImport':return acceptTravelFile()
 case 'exportTrip':return downloadTravel(false)
 case 'backupTrips':return downloadTravel(true)
 case 'checkUpdate':return checkForUpdate()
 case 'flights':return modal(flightTitle(+key),flightDetails(+key))
 case 'editFlight':return editFlight(+key)
 case 'airport':return airportEditor(+key)
 case 'lodging':stay=find(trip.stays,key);date=null;section='hotels';view='stay';break
 case 'trip':trip=find(db.trips,key);view='overview';return done('',true)
 case 'newTrip':case 'editTrip':return modal(a==='newTrip'?'Nuevo viaje':'Editar viaje',field('name','Nombre del viaje',a==='newTrip'?'':trip.name,'text','required maxlength="80"'),a)
 case 'view':view=key;if(key==='photos')album.scope='';break
 case 'atlas':return expandedTripMap()
 case 'pwaDismiss':sessionDismissed=true;$('#install').hidden=true;return
 case 'pwaRetry':return retryInstall()
 case 'deviceCheck':return deviceCheck()
 case 'download':return download()
 case 'prepare':trip.pack=fixture();save();return download()
 case 'newStay':case 'editStay':return stayEditor(key)
 case 'shiftStay':move(trip.stays,+k,+v);return done('Orden actualizado')
 case 'stay':stay=find(trip.stays,key);date=null;section='days';view='stay';break
 case 'back':
  if(view==='map'&&date)view='day'
  else if(view==='stay')view='overview'
  else{view='stay';date=null}
  break
 case 'section':section=key;if(section==='photos')album.style='collage';break
 case 'hotel':{
  editing=find(stay.hotels,key)
  const h=editing||{start:stay.start,end:stay.end}
  return modal('Hospedaje',searchBox('hotel')+'<div id="selection"></div>'+field('name','Nombre',h.name)+coords(h)+range(h,'required min="'+stay.start+'" max="'+stay.end+'"')+pair(optionalTime('checkin','Entrada',h),optionalTime('checkout','Salida',h)),'hotel')
 }
 case 'placeFor':stay=find(trip.stays,key);return placeEditor('')
 case 'place':return placeEditor(key)
 case 'transfer':case 'editTransfer':return transferEditor(key,a==='editTransfer')
 case 'removeTransfer':return modal('¿Quitar el traslado?',btn('confirmRemove','Trash2','Quitar','','primary'))
 case 'confirmRemove':trip.transfers=trip.transfers.filter(t=>t!==editing);return done('Traslado retirado')
 case 'day':stay=find(trip.stays,k);date=v;view='day';break
 case 'daySettings':{
  const d=getDay(stay,date),points=[['','Automático'],...hotels(stay,date).map(h=>[h.id,h.name]),...pointOptions(stay)]
  return modal('Ajustes del día',pair(field('start','Inicio',d.start,'time'),field('end','Fin',d.end,'time'))+select('priority','Prioridad',d.priority,prefs)+select('mode','Transporte',d.mode,modes)+select('from','Punto de partida',d.from,points)+select('to','Punto de cierre',d.to,points),'daySettings')
 }
 case 'assign':return choose(false)
 case 'assignOne':getDay(stay,date).stops.push({place:key,state:''});return done()
 case 'autoFor':stay=find(trip.stays,key);return choose(true)
 case 'auto':return choose(true)
 case 'sort':{
  const stops=getDay(stay,date).stops
  if(!stops.length)return toast('Añade paradas al día primero.')
  draft=propose(trip,stay,stops.map(st=>st.place),[date],true);return showDraft()
 }
 case 'reschedule':
  return modal('Mover a otro día',Object.keys(draft.days).map(d=>btn('moveDraft',d===k?'Check':'CalendarDays',fmt(d),key+'|'+d,'item')).join('')+btn('preview','ChevronLeft','Volver a la propuesta','','link'))
 case 'moveDraft':{
  const newDay=key.split('|')[2]
  if(k!==newDay)draft.days[newDay].stops.push(...draft.days[k].stops.splice(+v,1))
  return showDraft()
 }
 case 'preview':return showDraft()
 case 'exclude':{
  const st=draft.days[k].stops.splice(+v,1)[0]
  draft.pending.push({p:find(stay.places,st.place),reason:'Retirada de la propuesta'})
  return showDraft()
 }
 case 'shiftStop':move(getDay(stay,date).stops,+k,+v);return done()
 case 'stop':{
  editing=getDay(stay,date).stops[+key]
  const p=find(stay.places,editing.place)
  return modal(p.name,field('minutes','Duración (min)',editing.minutes??p.minutes,'number','min="0" max="1440" required')+select('mode','Llegar en',editing.mode,[['','Modo del día'],...modes])+select('state','Estado',editing.state,[['','Pendiente'],'Visitada','Omitida'])+btn('unassign','Minus','Quitar del día','','link'),'stop')
 }
 case 'unassign':getDay(stay,date).stops=getDay(stay,date).stops.filter(st=>st!==editing);return done()
 case 'map':nav={time:date?getDay(stay,date).start:'09:00',mode:date?getDay(stay,date).mode:'A pie',bike:true};view='map';break
 default:return mapAction(a,key,e)
 }
 const tabs=a==='view'?$('.tabs'):null
 const top=tabs?scrollY+tabs.previousElementSibling.getBoundingClientRect().bottom+
  parseFloat(getComputedStyle(tabs).marginTop)-parseFloat(getComputedStyle(tabs).top):0
 box.close();render(!['section','view'].includes(a))
 if(tabs&&scrollY>top)window.scrollTo(0,Math.max(0,top))
})
function launchRumbo(){
 initTopBar()
 initPhotoEvents()
 render()
 startInstall()
}
if(portable)loadPortableCities().catch(()=>{
 $('#problem').textContent='No se pudieron cargar todas las rutas locales. Revisa que el archivo esté completo y usa una versión reciente de iOS.'
 $('#problem').hidden=false
}).finally(launchRumbo)
else launchRumbo()

