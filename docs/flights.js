'use strict'
function layover(a,b){
 // Both timestamps refer to the connection airport. UTC parsing avoids the device's time zone.
 return (Date.parse(b.departure+'Z')-Date.parse(a.arrival+'Z'))/60000
}



function flightSummary(index){
 const [a,b]=trip.flights.slice(index,index+2)
 const when=span({start:a.departure.slice(0,10),end:b.arrival.slice(0,10)})
 return `<button class="ticket card" data-a="flights" data-id="${index}">
 <span class="ticketIcon">${icon('Plane',22)}</span>
 <span><small>${index?'Regreso':'Ida'} · ${when}</small><strong>${esc(a.from)} → ${esc(b.to)}</strong>
 <span>${localHour(a.departure.slice(11))} – ${localHour(b.arrival.slice(11))}${when.includes('–')?' (+1)':''} · ${esc(a.to)} ${duration(layover(a,b))}</span></span>
 ${icon('ChevronRight',17)}</button>`
}
function airportRow(link){
 return `<button class="item" data-a="airport" data-id="${link.flight}">${icon('Route')}
 <div><strong>${esc(link.label)}</strong><p>${link.time?(link.inbound?'Llegada a la ciudad ':'Salida al aeropuerto ')+localHour(link.time):'Horario por confirmar'}${link.note?' · '+esc(link.note):''}</p></div>${icon('Pencil',16)}</button>`
}
function flightDetails(index){
 const [a,b]=trip.flights.slice(index,index+2)
 const link=trip.airportLinks[index/2]
 const leg=(f,i)=>`<button class="item airLeg" data-a="editFlight" data-id="${i}">
 <div><small>${esc(f.number)} · ${esc(f.carrier)}</small>
 <strong>${esc(f.from)} → ${esc(f.to)}</strong>
 <p>${fmt(f.departure.slice(0,10))} · ${localHour(f.departure.slice(11))} → ${fmt(f.arrival.slice(0,10))} · ${localHour(f.arrival.slice(11))}${f.departure.slice(0,10)!==f.arrival.slice(0,10)?' (+1)':''}</p>
 ${f.note?`<p>${esc(f.note)}</p>`:''}</div>${icon('Pencil',16)}</button>`
 return `<p class="airNote">${icon('CircleCheck',16)} Vuelos confirmados · Horas locales</p>
 ${index?airportRow(link):''}${leg(a,index)}
 <div class="layover"><strong>${esc(a.to)} · ${duration(layover(a,b))}</strong> · Escala en el aeropuerto</div>
 ${leg(b,index+1)}${index?'':airportRow(link)}`
}
function flightTitle(index){
 const [a,b]=trip.flights.slice(index,index+2)
 return (index?'Regreso':'Ida')+' · '+a.from+' → '+b.to
}
function itineraryFlight(index){
 if(!trip.flights||view!=='itinerary')return ''
 return `<section class="card block"><h2>${esc(flightTitle(index))}</h2>${flightDetails(index)}</section>`
}
function editFlight(index){
 editing=trip.flights[index]
 const f=editing
 modal(f.from+' → '+f.to,
 field('number','Vuelo',f.number)+field('carrier','Aerolínea',f.carrier)+
 pair(field('departure','Salida · '+fmt(f.departure.slice(0,10)),f.departure.slice(11),'time'),
 field('arrival','Llegada · '+fmt(f.arrival.slice(0,10)),f.arrival.slice(11),'time'))+
 '<p>Usa la hora local de cada aeropuerto.</p>'+notes(f),'flight')
}
function updateFlight(data){
 if(!data.number||!data.carrier)return fail('Completa el número de vuelo y la aerolínea.')
 const next={...editing,...data,departure:editing.departure.slice(0,11)+data.departure,arrival:editing.arrival.slice(0,11)+data.arrival}
 if(Date.parse(next.departure+next.fromOffset)>=Date.parse(next.arrival+next.toOffset))return fail('Revisa las horas locales de salida y llegada.')
 const flights=trip.flights.map(f=>f===editing?next:f)
 for(const i of [0,2])if(layover(flights[i],flights[i+1])<=0)return fail('La conexión en '+flights[i].to+' debe salir después de la llegada.')
 if(trip.airportLinks.some(l=>l.time&&(l.inbound?l.time<flights[l.flight].arrival.slice(11):l.time>flights[l.flight].departure.slice(11))))return fail('Revisa primero el traslado al aeropuerto.')
 Object.assign(editing,next)
 done('Vuelo actualizado')
}
function airportEditor(index){
 editing=trip.airportLinks.find(l=>l.flight===index)
 const f=trip.flights[index],arr=editing.inbound
 const time=(arr?f.arrival:f.departure).slice(11)
 modal(editing.label,`<p>${esc(f.number)} · ${arr?'Llegada a '+esc(f.to):'Salida de '+esc(f.from)} a las ${localHour(time)}. Incluye el tiempo de trayecto y el margen que necesites en el aeropuerto.</p>`+
 field('time',arr?'Llegada prevista a '+esc(editing.city||'la ciudad'):'Hora de salir hacia el aeropuerto',editing.time,'time',(arr?'min':'max')+'="'+time+'"')+
 notes(editing)+'<p>Deja la hora vacía para mantener el traslado pendiente.</p>','airport')
}
function travelLabel(context,s){
 const {pending,airport}=context
 if(airport)return ' · '+((airport.inbound?'Llegada a ':'Vuelo a ')+esc(trip.flights[airport.flight].to)+' ')+localHour((airport.inbound?trip.flights[airport.flight].arrival:trip.flights[airport.flight].departure).slice(11))
 return (pending||[]).map(({from,to})=>' · '+(from===s?'Hacia '+esc(to.name):'Desde '+esc(from.name))+' · Hora pendiente').join('')
}
function travelActions(context){
 const {pending,airport,blocked}=context
 if(!pending)return ''
 return (airport?flightSummary(airport.inbound?0:2)+airportRow(airport):'')+
 pending.map(({from,to})=>{
  const t=trip.transfers.find(t=>t.from===from.id&&t.to===to.id)
  return btn(t?'editTransfer':'transfer','Route',esc(from.name)+' → '+esc(to.name)+' · '+(t?'Revisar':'Completar traslado'),t?.id||from.id,'link')
 }).join('')+(blocked?'<p class="layover">La planificación automática deja este día libre hasta que confirmes el traslado. Puedes añadir visitas manualmente.</p>':'')
}
function stayNights(s){
 return nText((Date.parse(s.end)-Date.parse(s.start))/86400000,'noche','noches')
}
function lodgingRow(s){
 if(!trip.flights)return ''
 return `<button class="item" data-a="lodging" data-id="${s.id}">${icon('BedDouble')}<div><strong>${stayNights(s)} en ${esc(s.name)}</strong>
 <p>${s.hotels.length?s.hotels.map(h=>esc(h.name)).join(' · '):'Hospedaje por completar'}</p></div>${icon('ChevronRight')}</button>`
}


if(typeof module!=='undefined')module.exports={layover}
