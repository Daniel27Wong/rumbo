
'use strict'
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9)
const copy=x=>JSON.parse(JSON.stringify(x))
const datePlus=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const dates=s=>Array.from({length:1+(Date.parse(s.end)-Date.parse(s.start))/86400000},(_,i)=>datePlus(s.start,i))
const mins=t=>t?Number(t.slice(0,2))*60+Number(t.slice(3,5)):0
function localHour(value){
 if(!value||typeof preferences==='undefined'||preferences.hour!=='12')return value
 const h=Number(value.slice(0,2))
 return (h%12||12)+value.slice(2,5)+(h<12?'\u202fAM':'\u202fPM')
}
const clock=m=>m<0?clock(1440+m)+' (día anterior)':localHour(String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0'))+(m>=1440?' (+1)':'')
const duration=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')
const prefs=['Menos tiempo de traslado','Más lugares','Más tiempo libre']
const modes=['A pie','Bici','Transporte público']
const dayDefaults=()=>({start:'09:00',end:'19:00',priority:prefs[0],mode:modes[0],from:'',to:'',stops:[]})
const getDay=(s,d)=>s.days[d]??=dayDefaults()
const find=(list,key)=>list.find(x=>x.id===key)
function move(list,i,delta){
 if(i>=0&&i+delta>=0&&i+delta<list.length)list.splice(i+delta,0,list.splice(i,1)[0])
}
const hotels=(s,d)=>s.hotels.filter(h=>h.start<=d&&h.end>=d)
const assigned=(s,k)=>dates(s).find(d=>s.days[d]?.stops.some(t=>t.place===k))
function setDates(s,start,end){
 const before=dates(s)
 const shift=(Date.parse(start)-Date.parse(s.start))/86400000
 const days={}
 before.forEach(d=>{
  const next=datePlus(d,shift)
  if(s.days[d]&&next<=end)days[next]=s.days[d]
 })
 for(const h of s.hotels){
  h.start=datePlus(h.start,shift)
  h.end=datePlus(h.end,shift)
  if(h.start>end)h.start=end
  if(h.end>end)h.end=end
 }
 Object.assign(s,{days,start,end})
}
function demo(){
 const stay=(name,country,start,end)=>({id:id(),name,country,start:'2027-06-'+start,end:'2027-06-'+end,hotels:[],places:[],days:{}})
 const a=stay('Barcelona','España','09',12), b=stay('Roma','Italia',12,15), c=stay('Lisboa','Portugal',15,18)
 function hotel(s,name,lat,lon,start=s.start,end=s.end){s.hotels.push({id:id(),name,lat,lon,start,end,checkin:'15:00',checkout:'11:00'})}
 hotel(a,'Casa Eixample',41.389,2.166,a.start,'2027-06-10')
 hotel(a,'Hotel Marina',41.381,2.186,'2027-06-11')
 hotel(b,'Casa del Sole',41.899,12.48)
 hotel(c,'Pensão Azul',38.71,-9.14)
 function add(s,day,name,lat,lon,type='Atracción',minutes=60,fixed='',open='',close=''){
  const p={id:id(),name,lat,lon,type,minutes,fixed,open,close,source:'Demo'}
  s.places.push(p)
  if(day)getDay(s,datePlus(s.start,day-1)).stops.push({place:p.id,state:''})
  return p
 }
 add(a,1,'Casa Batlló',41.392,2.165,'Atracción',75,'','09:00','19:00')
 add(a,1,'Sagrada Familia',41.404,2.174,'Atracción',90,'14:00','09:00','18:00')
 add(a,1,'Parc de la Ciutadella',41.389,2.186,'Parque',50)
 add(a,2,'Mercado de la Boquería',41.381,2.172,'Restaurante',45)
 add(a,4,'Barrio Gótico',41.383,2.177,'Paseo',50)
 add(a,0,'Museo Picasso',41.385,2.181,'Museo',90,'','10:00','18:00')
 add(a,0,'Palau de la Música',41.388,2.175)
 add(a,0,'Café del Mar',41.38,2.187,'Restaurante',45,'','07:00','08:00')
 const airport=(s,name,lat,lon)=>add(s,0,name,lat,lon,'Terminal',0)
 const elprat=airport(a,'El Prat · T1',41.29,2.074)
 const fco=airport(b,'Fiumicino · T3',41.794,12.25)
 const lis=airport(c,'Humberto Delgado · T1',38.77,-9.13)
 add(b,1,'Fontana di Trevi',41.901,12.483)
 add(b,2,'Coliseo',41.89,12.492,'Atracción',120,'10:30')
 add(b,2,'Foro Romano',41.892,12.485)
 add(b,0,'Panteón de Roma',41.899,12.477)
 add(b,0,'Piazza Navona',41.899,12.473,'Paseo',40)
 add(c,1,'Praça do Comércio',38.708,-9.137)
 add(c,2,'Torre de Belém',38.692,-9.216)
 add(c,2,'Monasterio de los Jerónimos',38.698,-9.206)
 add(c,0,'Alfama',38.711,-9.13,'Paseo',90)
 function flight(from,to,origin,target,dep,arr){
  getDay(from,from.end).mode=modes[2]
  getDay(to,to.start).mode=modes[2]
  return {id:id(),from:from.id,to:to.id,origin:origin.id,target:target.id,mode:'Vuelo',departure:from.end+'T'+dep,arrival:to.start+'T'+arr,margin:90,note:'Reserva de prueba'}
 }
 return {id:id(),name:'Europa del Sur',demo:true,stays:[a,b,c],transfers:[flight(a,b,elprat,fco,'13:30','15:20'),flight(b,c,fco,lis,'10:45','12:55')]}
}
function review(trip,t){
 const i=trip.stays.findIndex(s=>s.id===t.from)
 return i<0||trip.stays[i+1]?.id!==t.to||t.departure.slice(0,10)!==trip.stays[i].end||t.arrival.slice(0,10)!==trip.stays[i+1].start
}
function distance(a,b){
 return Math.hypot((a.lat-b.lat)*111,(a.lon-b.lon)*111*Math.cos((+a.lat + +b.lat)*Math.PI/360))
}
function estimate(a,b,mode){
 if(!a||!b||a.id===b.id)return 0
 const km=distance(a,b)*1.26
 return Math.ceil(mode===modes[2]?8+km*2.5:km*(mode===modes[1]?4:12.5))
}
// Keep travel dates flexible until actual local times are entered.
function travelContext(trip,s,date){
 if(!trip.flights)return {}
 const i=trip.stays.indexOf(s),pending=[]
 for(const index of [i-1,i]){
  const from=trip.stays[index],to=trip.stays[index+1]
  if(!from||!to||(from===s?from.end:to.start)!==date)continue
  if(!trip.transfers.some(t=>t.from===from.id&&t.to===to.id&&!review(trip,t)))
   pending.push({from,to})
 }
 const airport=trip.airportLinks.find(l=>l.stay===s.id&&
  (l.inbound?trip.flights[l.flight].arrival:trip.flights[l.flight].departure).startsWith(date))
 const blocked=pending.length>0||!!(airport&&!airport.time)
 const flight=airport&&trip.flights[airport.flight]
 const earliest=airport?.inbound?mins(airport.time||flight.arrival.slice(11)):0
 const latest=airport&&!airport.inbound?mins(airport.time||flight.departure.slice(11)):undefined
 return {pending,airport,blocked,earliest,latest}
}
function schedule(trip,s,date,day){
 const context=travelContext(trip,s,date)
 const incoming=trip.transfers.find(t=>t.to===s.id&&t.arrival.startsWith(date))
 const outgoing=trip.transfers.find(t=>t.from===s.id&&t.departure.startsWith(date))
 const lodging=hotels(s,date)
 const points=[...s.places,...lodging]
 const start=find(points,day.from)||(incoming?find(points,incoming.target):lodging.at(-1))
 const finish=find(points,day.to)||(outgoing?find(points,outgoing.origin):lodging.at(-1))
 const segments=[]
 let prev=start, time=Math.max(mins(day.start),context.earliest||0,incoming?mins(incoming.arrival.slice(11)):0),travel=0,visits=0
 const begin=time, rows=[],issues=[]
 const gap=day.priority===prefs[2]?30:0
 function link(p,mode){
  const route=typeof actualRoute==='function'&&prev&&p&&prev.id!==p.id?actualRoute(prev,p,mode,date,time):null
  const leg=route?.minutes??estimate(prev,p,mode)
  if(prev&&p&&prev.id!==p.id)segments.push({from:prev,to:p,mode,route,start:time,minutes:leg})
  time+=leg; travel+=leg; prev=p
  return leg
 }
 for(const stop of day.stops){
  const p=find(s.places,stop.place)
  if(!p||stop.state==='Omitida')continue
  const mode=stop.mode||day.mode, leg=link(p,mode), arrival=time
  time=Math.max(time,mins(p.open),mins(p.fixed))
  let warning=''
  if(p.fixed&&time>mins(p.fixed))warning='No llegas a la reserva de las '+localHour(p.fixed)
  const enter=time
  const visit=stop.minutes??p.minutes
  time+=visit; visits+=visit
  if(p.close&&time>mins(p.close))warning+=' Cierra a las '+localHour(p.close)
  if(warning)issues.push(p.name+' · '+warning)
  rows.push({p,leg,mode,arrival,enter,leave:time,stop,warning})
  time+=gap
 }
 const last=link(finish,day.mode)
 const terminal=find(points,outgoing?.origin)
 const extra=terminal&&terminal!==finish?link(terminal,day.mode):0
 const deadline=outgoing?mins(outgoing.departure.slice(11))-outgoing.margin:undefined
 if(time>deadline)issues.push('Llegas tarde a la terminal por '+duration(time-deadline))
 if(time>context.latest)issues.push('El plan supera el límite de salida hacia el aeropuerto.')
 if(time>mins(day.end))issues.push('El día supera las '+localHour(day.end))
 return {context,begin,start,finish,segments,rows,last,travel,visits,time,deadline,incoming,outgoing,issues,extra,terminal}
}
// Try all insertion points without displacing an existing reservation.
function propose(trip,s,keys,datesToPlan,manual=false){
 const days={},pending=[]
 for(const d of datesToPlan){
  days[d]=copy(s.days[d]||dayDefaults())
  if(manual)days[d].stops=[]
 }
 const candidates=keys.map(k=>find(s.places,k)).filter(Boolean)
 const many=Object.values(days).some(day=>day.priority===prefs[1])
 candidates.sort((a,b)=>Number(!!b.fixed)-Number(!!a.fixed)||(many?a.minutes-b.minutes:0))
 for(const p of candidates){
  let best,reason
  for(const d of datesToPlan){
   const day=days[d],base=schedule(trip,s,d,day)
   if(!manual&&base.context.blocked){
    reason??='Falta confirmar el horario de traslado.'
    continue
   }
   for(let i=0;i<=day.stops.length;i++){
    const trial=copy(day)
    const old=s.days[d]?.stops.find(st=>st.place===p.id)
    trial.stops.splice(i,0,old||{place:p.id,state:''})
    const result=schedule(trip,s,d,trial)
    if(result.issues.length){reason??=result.issues[0];continue}
    const score=result.travel-base.travel+(day.priority===prefs[2]?day.stops.length*60:day.priority===prefs[1]?(result.time-base.time):0)
    if(!best||score<best.score)best={d,score,trial}
   }
  }
  if(best)days[best.d]=best.trial
  else pending.push({p,reason})
 }
 return {days,pending}
}
if(typeof module!=='undefined')module.exports={travelContext,demo,datePlus,dates,getDay,dayDefaults,schedule,propose,move,review,setDates,assigned,modes,prefs,hotels,mins,clock,distance}

