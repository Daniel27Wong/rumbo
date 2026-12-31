
'use strict'
// A reproducible synthetic network. Coordinates are for testing only.
const zone={west:2.158,east:2.194,south:41.377,north:41.407}
const valid=d=>d>='2027-06-09'&&d<='2027-06-12'
const inside=p=>p&&p.lat>=zone.south&&p.lat<=zone.north&&p.lon>=zone.west&&p.lon<=zone.east
function fixture(){
 const nodes=[],edges=[]
 const add=(a,b,walk,bike,line='')=>edges.push({a,b,walk,bike,line})
 for(let y=0;y<=10;y++)for(let x=0;x<=9;x++){
  const index=nodes.length
  nodes.push({lat:zone.south+.003*y,lon:zone.west+.004*x})
  if(x&&!(x===5&&[2,3,7].includes(y)))add(index-1,index,4,y===5?0:2)
  if(y&&!(y===6&&[1,2,7].includes(x)))add(index-10,index,4,x===2?0:2)
 }
 add(12,42,3,0,'B1');add(42,47,4,0,'M2');add(47,87,3,0,'B3')
 add(42,84,4,0,'M4')
 return {nodes,edges,from:'2027-06-09',to:'2027-06-12',wc:[
  {name:'Baño del parque',lat:41.389,lon:2.182,access:'yes',fee:'no',hours:'08:00 – 20:00'},
  {name:'Baño de la plaza',lat:41.398,lon:2.166,access:'yes',fee:'no',hours:'Sin horario conocido'},
  {name:'Sin confirmar',lat:41.391,lon:2.17,access:'yes'},
  {name:'Solo clientes',lat:41.391,lon:2.181,access:'customers',fee:'no'}
 ]}
}
const publicToilets=data=>data.wc.filter(p=>p.access==='yes'&&p.fee==='no')
const stationNames={12:'Marina',42:'Centro',47:'Parque',87:'Norte',84:'Basílica'}
function route(graph,from,to,time,mode,date){
 if(!graph||!inside(from)||!inside(to))return {error:'Fuera de la zona de prueba. Puedes consultar la ficha del destino.'}
 const {nodes,edges}=graph
 const nearest=p=>nodes.reduce((best,q,i)=>distance(q,p)<distance(nodes[best],p)?i:best,0)
 const begin=nearest(from),end=nearest(to)
 const times=nodes.map(()=>Infinity),seen=new Set(),parents=[]
 const bike=mode==='Bici'
 const connector=(p,i)=>Math.ceil(distance(p,nodes[i])*(bike?4:12))
 times[begin]=time+connector(from,begin)
 const transit=mode==='Transporte público'&&date>=graph.from&&date<=graph.to
 while(true){
  let a=-1
  for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&times[i]<(times[a]??Infinity))a=i
  if(a<0||a===end)break
  seen.add(a)
  for(const edge of edges){
   if(edge.a!==a&&edge.b!==a)continue
   const b=edge.a===a?edge.b:edge.a
   const cost=bike?edge.bike:edge.walk
   if(!cost||(edge.line&&!transit))continue
   let depart=times[a]
   if(edge.line){
    const first=360+['B1','M2','B3','M4'].indexOf(edge.line)*2
    depart=first+Math.max(0,Math.ceil((depart-first)/10))*10
    if(depart>=1320)continue
   }
   if(depart+cost<times[b]){
    times[b]=depart+cost
    parents[b]={a,b,line:edge.line,depart,arrive:depart+cost,wait:depart-times[a]}
   }
  }
 }
 if(!isFinite(times[end]))return {error:'No hay camino disponible.'}
 const legs=[]
 for(let i=end;i!==begin;i=parents[i].a)legs.unshift(parents[i])
 const arrive=times[end]+connector(to,end)
 const notice=mode!=='Transporte público'?'':!transit?'Horarios fuera de vigencia. Solo se calcula a pie.':time>=1320?'Sin más servicios hoy. Solo se calcula a pie.':''
 return {legs,mode,arrive,notice,minutes:arrive-time,points:[from,nodes[begin],...legs.map(l=>nodes[l.b]),to]}
}
if(typeof module!=='undefined')module.exports={fixture,route,publicToilets,inside}

