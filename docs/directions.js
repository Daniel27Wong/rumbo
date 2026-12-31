
'use strict'
const RumboData={},RumboPlaces={}
const cityAreas={bcn:'Barcelona',rom:'Roma',lis:'Lisboa',xat:'Xàtiva',prg:'Praga',bud:'Budapest',vie:'Viena',vlc:'Valencia'}
const networks=new Map(),directionsMemo=new Map()
const metres=(a,b)=>distance(a,b)*1000
function regionOf(p){
 if(!p)return
 return Object.keys(cityAreas).find(k=>{
  if(!RumboData[k])return false
  const [south,west,north,east]=RumboData[k].bounds
  return p.lat>=south&&p.lat<=north&&p.lon>=west&&p.lon<=east
 })
}
function streetGraph(key){
 if(networks.has(key))return networks.get(key)
 const data=RumboData[key]
 const xy=Int32Array.from(data.points),size=xy.length/2
 const dx=.111195*Math.cos(xy[0]*Math.PI/180e6)
 const weight=(x,y,i)=>Math.hypot((xy[i*2]-x)*.111195,(xy[i*2+1]-y)*dx)
 const point=i=>({lat:xy[i*2]/1e6,lon:xy[i*2+1]/1e6})
 const costs=new Float64Array(size),parent=new Int32Array(size),via=new Int32Array(size)
 // CSR adjacency, with a separate accessibility bit per mode and direction.
 const offsets=new Int32Array(size+1)
 for(let i=0;i<data.edges.length;i+=4){offsets[data.edges[i]+1]++;offsets[data.edges[i+1]+1]++}
 for(let i=1;i<=size;i++)offsets[i]+=offsets[i-1]
 const cursor=offsets.slice(),total=offsets[size]
 const dest=new Int32Array(total),length=new Float32Array(total),flags=new Uint8Array(total),title=new Uint32Array(total)
 const sets=[1,4].map(()=>new Int32Array(size).fill(-1))
 function root(set,i){while(set[i]>=0)i=set[i];return i}
 function join(set,x,y){
  let a=root(set,x),b=root(set,y)
  if(a===b)return
  if(set[a]>set[b])[a,b]=[b,a]
  set[a]+=set[b];set[b]=a
 }
 function edge(a,b,f,n){
  const i=cursor[a]++
  dest[i]=b;flags[i]=f;title[i]=n;length[i]=weight(xy[2*a],xy[2*a+1],b)
 }
 for(let i=0;i<data.edges.length;i+=4){
  const a=data.edges[i],b=data.edges[i+1],bits=data.edges[i+2],n=data.edges[i+3]
  edge(a,b,bits&21,n);edge(b,a,((bits>>1)&5)|(bits&16),n)
  if(bits&3)join(sets[0],a,b)
  if(bits&12)join(sets[1],a,b)
 }
 const grid=new Map()
 function cell(y,x){return Math.floor(y/2000)*200000+Math.floor(x/2000)}
 for(let i=0;i<size;i++){
  const key=cell(xy[i*2],xy[i*2+1])
  if(!grid.has(key))grid.set(key,[])
  grid.get(key).push(i)
 }
 const cache=new Map()
 function snap(p,bike){
  const k=[p.lat,p.lon,bike].join()
  if(cache.has(k))return cache.get(k)
  const y=p.lat*1e6,x=p.lon*1e6,c=cell(y,x),set=sets[+bike]
  let best=180,node=-1
  for(let j=-1;j<=1;j++)for(let l=-2;l<=2;l++){
   for(const i of grid.get(c+j*200000+l)||[]){
    const d=weight(y,x,i)
    if(d<best&&set[root(set,i)]<-1000){node=i;best=d}
   }
  }
  const result={node,metres:best}
  if(cache.size>2500)cache.clear()
  cache.set(k,result)
  return result
 }
 function solve(a,b,bike){
  const start=snap(a,bike),finish=snap(b,bike),src=start.node,end=finish.node
  if(src<0||end<0)return null
  const mode=bike?4:1,heap=[]
  function push(node,score){
   let i=heap.length
   while(i){
    const up=(i-1)>>1
    if(heap[up].score<=score)break
    heap[i]=heap[up];i=up
   }
   heap[i]={node,score,g:costs[node]}
  }
  function pop(){
   const result=heap[0],tail=heap.pop()
   if(heap.length){
    let i=0
    while(2*i+1<heap.length){
     let j=2*i+1
     if(j+1<heap.length&&heap[j+1].score<heap[j].score)j++
     if(heap[j].score>=tail.score)break
     heap[i]=heap[j];i=j
    }
    heap[i]=tail
   }
   return result
  }
  costs.fill(Infinity);costs[src]=0;push(src,0)
  while(heap.length){
   const {node:u,g}=pop()
   if(u===end)break
   if(g!==costs[u])continue
   for(let i=offsets[u];i<offsets[u+1];i++){
    if(!(flags[i]&mode))continue
    const v=dest[i],cost=g+length[i]*(flags[i]&16?1.9:1)
    if(cost>=costs[v])continue
    costs[v]=cost;parent[v]=u;via[v]=i
    push(v,cost+weight(xy[end*2],xy[end*2+1],v))
   }
  }
  if(!isFinite(costs[end]))return null
  let streetLength=0
  const points=[point(end)],roads=[]
  for(let i=end;i!==src;i=parent[i]){
   const link=via[i],name=data.names[title[link]]
   streetLength+=length[link]
   points.push(point(parent[i]))
   if(name&&roads.at(-1)!==name)roads.push(name)
  }
  const access=start.metres+finish.metres
  return {mode:bike?'Bici':'A pie',metres:Math.round(streetLength+access),access:Math.round(access),
   minutes:Math.ceil(costs[end]/(bike?230:80)+access/80),points:points.reverse(),roads:roads.reverse(),from:a,to:b}
 }
 const graph={solve}
 data.edges=null;data.points=null
 networks.set(key,graph)
 return graph
}
function surfaceRoute(a,b,mode){
 const code=[a.lat,a.lon,b.lat,b.lon,mode].join('|')
 if(directionsMemo.has(code))return directionsMemo.get(code)
 if(a.lat===b.lat&&a.lon===b.lon)return {mode,minutes:0,metres:0,access:0,points:[a],roads:[]}
 const k=regionOf(a)
 if(!k||regionOf(b)!==k)return null
 if(directionsMemo.size>450)directionsMemo.clear()
 const value=streetGraph(k).solve(a,b,mode==='Bici')
 directionsMemo.set(code,value)
 return value
}
function activeTrains(date){
 const gt=RumboData.fgc
 const ids=gt.days[date.replaceAll('-','')]
 if(!ids)return null
 const trips=[]
 for(const idx of ids)for(const tr of gt.services[idx])trips.push(tr)
 for(const idx of gt.days[datePlus(date,-1).replaceAll('-','')]||[]){
  for(const [line,head,shape,stops] of gt.services[idx]){
   if(stops.at(-1)[1]>=86400)trips.push([line,head,shape,stops.map(([s,a,d])=>[s,a-86400,d-86400])])
  }
 }
 return trips
}
function railShape(id,from,to){
 const pts=RumboData.fgc.shapes[id]||[]
 const near=p=>pts.reduce((best,[lon,lat],i)=>{
  const d=metres(p,{lat,lon})
  return d<best.d?{d,i}:best
 },{d:Infinity}).i
 const i=near(from),j=near(to)
 return i<j?pts.slice(i,j+1).map(([lon,lat])=>({lon,lat})):[]
}
function railRoute(a,b,date,time){
 if(regionOf(a)!=='bcn'||regionOf(b)!=='bcn')return null
 const trips=activeTrains(date)
 if(!trips)return null
 const stations=RumboData.fgc.stops
 const nearby=p=>Object.keys(stations).filter(k=>metres(p,stations[k])<1450).sort((x,y)=>metres(p,stations[x])-metres(p,stations[y])).slice(0,3)
 const first=nearby(a),last=nearby(b)
 if(!first.length||!last.length)return null
 const labels={}
 for(const key of first){
  const walk=surfaceRoute(a,stations[key],'A pie')
  if(walk)labels[key]={arrival:(time+walk.minutes)*60,start:walk,rides:[]}
 }
 // Relax only from the preceding round. Allow one transfer with a 3 min buffer.
 for(let n=0;n<2;n++){
  const prev={...labels}
  for(const [line,head,shape,visits] of trips){
   let board
   for(const [key,arr,dep] of visits){
    if(board&&(!labels[key]||labels[key].arrival>arr)){
     labels[key]={arrival:arr,start:board.prev.start,rides:[...board.prev.rides,{line,head,shape,from:stations[board.key],to:stations[key],departure:board.dep,arrival:arr,wait:board.dep-board.prev.arrival}]}
    }
    if(!board&&prev[key]&&prev[key].arrival+(n?180:120)<=dep)board={key,dep,prev:prev[key]}
   }
  }
 }
 let result=null
 for(const key of last){
  const path=labels[key]
  if(!path?.rides.length)continue
  const end=surfaceRoute(stations[key],b,'A pie')
  if(!end)continue
  const minutes=Math.ceil(path.arrival/60)+end.minutes-time
  if(!result||result.minutes>minutes)result={...path,end,minutes,mode:'Transporte público'}
 }
 if(result)for(const ride of result.rides)ride.points=railShape(ride.shape,ride.from,ride.to)
 return result
}
function actualRoute(a,b,mode,date,time){
 if(!a||!b||a===b)return null
 if(mode==='Transporte público')return railRoute(a,b,date,time)
 return surfaceRoute(a,b,mode)
}
function transitStatus(a,b,d){
 if(regionOf(a)!=='bcn'||regionOf(b)!=='bcn')return 'No hay horarios locales para este trayecto.'
 if(!RumboData.fgc.days[d.replaceAll('-','')])return 'No hay horarios FGC vigentes para esa fecha.'
 return 'No hay una conexión FGC disponible en la zona y hora elegidas.'
}
if(typeof module!=='undefined')module.exports={RumboData,RumboPlaces,regionOf,actualRoute,activeTrains,surfaceRoute,railRoute}

