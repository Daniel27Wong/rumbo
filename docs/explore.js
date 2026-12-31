
'use strict'
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
const townNames={rome:'Roma',lisbon:'Lisboa',london:'Londres',paris:'París',munich:'Múnich',florence:'Florencia',milan:'Milán',vienna:'Viena','new york city':'Nueva York',brussels:'Bruselas',berlin:'Berlín',prague:'Praga',venice:'Venecia',tokyo:'Tokio',athens:'Atenas'}
const countries=new Intl.DisplayNames('es',{type:'region'})
function townSearch(q){
 const needle=fold(q)
 if(needle.length<2)return []
 const exact=[],partial=[]
 for(const [name,cc,lat,lon,alt] of RumboPlaces.towns){
  const alias=townNames[fold(name)]||townNames[fold(alt)]
  const names=[name,alt,alias].map(fold)
  if(!names.some(n=>n.startsWith(needle)))continue
  const list=names.includes(needle)?exact:partial
  if(list.length<10)list.push({name:alias||name,country:countries.of(cc),lat,lon,source:'GeoNames'})
 }
 return [...exact,...partial].slice(0,10)
}
function stayCentre(s){
 if(located(s))return s
 const city=cityCentres[fold(s.name)]
 if(city)return {lat:city[1],lon:city[0]}
 const matches=townSearch(s.name).filter(t=>fold(t.name)===fold(s.name))
 return s.hotels[0]||s.places[0]||matches.find(t=>fold(t.country)===fold(s.country))||matches[0]
}
const editorial={
 bcn:[['Sagrada Família','Gaudí y sus fachadas en el Eixample.',41.4036,2.1744],['Casa Batlló','Arquitectura modernista en el Passeig de Gràcia.',41.3916,2.1649],['Casa Milà','Otra parada de la ruta de Gaudí.',41.3954,2.1619],['Disfrutar','Tres estrellas MICHELIN en 2026. Menús de degustación de cocina creativa.','es/es/catalunya/barcelona/restaurante/disfrutar']],
 rom:[['Colosseo','Combina el anfiteatro con un paseo por los foros.',41.89026,12.492374],['Pantheon','Una parada para ver la cúpula del antiguo templo.'],['Armando al Pantheon','Cocina tradicional romana cerca del Panteón.','it/it/lazio/roma/ristorante/da-armando-al-pantheon']],
 lis:[['Torre de Belém','Un paseo junto al Tajo.'],['Castelo de São Jorge','Vistas sobre los tejados del centro.'],['Mosteiro dos Jerónimos','Complementa una visita a Belém.'],['Belcanto','Dos estrellas MICHELIN en 2026. Cocina portuguesa contemporánea en Chiado.','en/lisboa-region/lisboa/restaurant/belcanto']]
}
const locationIndex={}
function catalogue(key){
 if(!key)return []
 if(locationIndex[key])return locationIndex[key]
 const list=RumboPlaces[key].filter(p=>p[3]!=='Baño'||p[7]==='yes/no').map(([name,lat,lon,type,hours,alias,cuisine,wc])=>({name,lat,lon,type,hours,alias,cuisine,wc,source:'OpenStreetMap · ODbL'}))
 if(key==='bcn')for(const p of Object.values(RumboData.fgc.stops))list.unshift({...p,type:'Terminal',source:'FGC · CC BY 4.0'})
 for(const [name,review,x,y] of editorial[key]||[]){
  const michelin=typeof x==='string'
  let p=list.find(p=>p.name===name&&(michelin?p.type==='Restaurante':p.type==='Atracción')&&(!y||p.lat===x))
  if(!p&&y){p={name,lat:x,lon:y,type:'Atracción',source:'Selección Rumbo'};list.unshift(p)}
  if(!p)continue
  p.review=review
  p.guide=michelin?'Guía MICHELIN':'Wikivoyage'
  p.url=michelin?'https://guide.michelin.com/'+x:'https://en.wikivoyage.org/wiki/'+({bcn:'Barcelona',rom:'Rome',lis:'Lisbon'})[key]
 }
 return locationIndex[key]=list
}
function spotSearch(s,q,category,point){
 const centre=point||stayCentre(s)
 const items=catalogue(regionOf(centre))
 const needle=fold(q)
 const words=needle.split(/\s+/)
 const result=[]
 for(const p of items){
  if(category&&p.type!==category)continue
  const name=fold(p.name)
  const terms=[name,p.alias,p.cuisine,p.type,p.type==='Hospedaje'?'hotel':'',p.name==='Colosseo'?'coliseo':'',p.name==='Pantheon'?'panteon':''].map(fold).join(' ')
  if(!words.every(w=>terms.includes(w)))continue
  const dist=metres(centre,p)
  const rank=(needle&&name===needle?-100000:needle&&name.startsWith(needle)?-20000:0)+(p.guide?-10000:0)+dist
  result.push({...p,dist,rank})
 }
 return result.sort((a,b)=>a.rank-b.rank)
}
function curated(centre){
 const nearby=spotSearch(stay,'','',centre)
 const guides=nearby.filter(p=>p.guide)
 if(guides.length)return guides
 const names=new Set()
 return nearby.filter(p=>{
  if(!['Museo','Parque','Atracción'].includes(p.type)||names.has(p.name))return false
  names.add(p.name)
  return true
 }).slice(0,30)
}
function guideCard(p){
 const google='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.name+' '+p.lat+','+p.lon)
 return `${p.review?`<p>${esc(p.review)} <a href="${esc(p.url)}" rel="noopener noreferrer" target="_blank">${esc(p.guide)} ↗</a></p>`:''}
 <p>${esc(hoursInText(p.hours)||'Horario desconocido')} · ${esc(p.source)}${p.wc==='yes/no'?' · Acceso público y gratuito':''}</p>
 <a target="_blank" rel="noopener noreferrer" href="${esc(google)}">Consultar valoraciones en Google Maps ↗</a>`
}
let searchSession=null,photonLast=0
function searchBox(kind){
 const city=kind==='city'
 return `<section class="finder" data-kind="${kind}">
 <div class="row"><input type="search" autocomplete="off" placeholder="${city?'Buscar ciudad':kind==='hotel'?'Buscar hotel o dirección':'Buscar por nombre o dirección'}" aria-label="Buscar" id="searchTerm"><button type="button" data-a="discoverOnline" class="outline" title="Buscar con Photon">${icon('Search',17)}En línea</button></div>
 ${['poi','explore'].includes(kind)?`<div class="filters">${[['','Todo'],['Restaurante','Comer'],['Atracción','Atracciones'],['Museo','Museos'],['Parque','Parques'],['Terminal','Transporte'],['Baño','Baños gratuitos']].map(([k,t])=>btn('discoverType','',t,k,k?'':'selected')).join('')}</div>`:''}
 <div id="choices"></div><small class="credit">${city?'GeoNames · CC BY':'© OpenStreetMap · ODbL'} · En línea con Photon</small></section>`
}
function finderState(){
 const root=$('.finder')
 if(!root)return null
 if(searchSession?.root!==root)searchSession={root,kind:root.dataset.kind,type:root.dataset.kind==='hotel'?'Hospedaje':'',items:[]}
 return searchSession
}
function renderSearch(session,items,msg=''){
 if(!session?.root.isConnected)return
 session.items=items
 $('#choices').innerHTML=msg?`<p>${esc(msg)}</p>`:items.map((p,i)=>`<button type="button" data-a="discoverPick" data-id="${i}" class="item">${icon(kinds[p.type]||'MapPin',17)}<div><strong>${esc(p.name)}</strong><p>${esc([p.country||p.type,p.guide,p.detail,p.dist!=null?kmText(p.dist):''].filter(Boolean).join(' · '))}</p></div>${icon('ChevronRight',16)}</button>`).join('')
}
function runLocal(){
 const session=finderState()
 if(!session)return
 session.request=id()
 const q=$('#searchTerm').value.trim()
 if(!q&&session.kind!=='explore'&&!session.type)return renderSearch(session,[])
 const point=view==='map'&&streetMap?currentMapCentre():view==='day'&&date?schedule(trip,stay,date,getDay(stay,date)).rows[0]?.p:null
 const rows=session.kind==='city'?townSearch(q):spotSearch(stay,q,session.type,point).slice(0,12)
 renderSearch(session,rows,rows.length?'':session.kind==='city'&&q.length<2?'Escribe al menos dos letras.':'Sin resultados locales. Prueba la búsqueda en línea o introduce el punto manualmente.')
}
function currentMapCentre(){
 const c=streetMap.getCenter()
 return {lat:c.lat,lon:c.lng}
}
async function runOnline(){
 const session=finderState(),q=$('#searchTerm').value.trim()
 if(q.length<2)return renderSearch(session,[],'Escribe al menos dos letras.')
 if(session.type==='Baño')return renderSearch(session,[],'Solo mostramos baños con acceso y gratuidad confirmados en los datos locales.')
 if(!navigator.onLine)return renderSearch(session,[],'Sin conexión. Sigue disponible la búsqueda local.')
 if(Date.now()-photonLast<1500)return renderSearch(session,[],'Espera un momento para repetir la consulta.')
 const token=session.request=id()
 photonLast=Date.now()
 renderSearch(session,[],'Buscando en Photon…')
 const city=session.kind==='city'
 const params=new URLSearchParams({q:city?q:q+', '+stay.name,limit:'10'})
 if(!city){
  const centre=stayCentre(stay)
  if(centre){params.set('lat',centre.lat);params.set('lon',centre.lon)}
 }
 try{
  const res=await fetch('https://photon.komoot.io/api/?'+params,{signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error(res.status)
  const data=await res.json()
  const items=[]
  for(const f of data.features){
   const props=f.properties,[lon,lat]=f.geometry.coordinates
   if(!located({lat,lon})||!props.name||props.osm_value==='toilets')continue
   if(city&&!['city','district','locality','county','state'].includes(props.type))continue
   const type={restaurant:'Restaurante',cafe:'Restaurante',hotel:'Hospedaje',hostel:'Hospedaje',museum:'Museo',park:'Parque',station:'Terminal',attraction:'Atracción'}[props.osm_value]||'Otro'
   if(!city&&session.type&&session.kind!=='hotel'&&type!==session.type)continue
   items.push({name:props.name,country:props.countrycode?countries.of(props.countrycode.toUpperCase()):props.country||'',detail:[props.city,props.street].filter(Boolean).join(' '),lat,lon,type,source:'Photon · OpenStreetMap · ODbL'})
  }
  if(token===session.request)renderSearch(session,items,items.length?'':'Photon no encontró coincidencias.')
 }catch(e){
  if(token===session.request)renderSearch(session,[],String(e.message)==='429'?'Photon ha limitado las consultas. Usa la búsqueda local.':'No se pudo consultar Photon. Puedes buscar localmente.')
 }
}
function chooseSpot(p){
 const existing=stay.places.find(a=>fold(a.name)===fold(p.name)&&metres(a,p)<300)
 placeEditor(existing?stay.id+'|'+existing.id:'')
 fillFinder(p)
 if((view==='day'||view==='map')&&date&&!existing)box.querySelector('[name=date]').value=date
}
function fillFinder(p){
 const form=box.querySelector('form')
 form.spot=p
 for(const k of ['name','country','lat','lon','type'])if(form.elements[k]&&p[k]!=null&&!(k==='type'&&p.type==='Hospedaje'))form.elements[k].value=p[k]
 if(p.type==='Baño'&&form.elements.minutes)form.elements.minutes.value=10
 $('#choices').innerHTML=''
 $('#searchTerm').value=''
 $('#selection').innerHTML=p.country&&form.dataset.form==='stay'?`<p>${esc(p.name)} · ${esc(p.source)}</p>`:guideCard(p)
}
function discoverAction(a,key){
 if(a==='discoverOnline')return runOnline()
 if(a==='discoverType'){
  finderState().type=key
  document.querySelectorAll('.filters button').forEach(b=>b.classList.toggle('selected',b.dataset.id===key))
  return runLocal()
 }
 if(a==='discoverPick'){
  const s=finderState(),p=s.items[+key]
  if(s.kind==='explore')return chooseSpot(p)
  fillFinder(p)
 }
 if(a==='discover'){
  modal('Explorar '+stay.name,searchBox('explore')+'<p>Selección de guías y lugares cercanos. Las distancias se muestran en línea recta.</p>')
  runLocal()
 }
}
function applyDiscovery(form,data){
 const p=form.spot
 if(!p)return
 if(form.dataset.form==='stay'){
  if(data.name===p.name&&data.country===p.country)Object.assign(data,{lat:p.lat,lon:p.lon,source:p.source})
 }else{
  for(const k of ['hours','guide','url','review','source','wc'])data[k]=p[k]||''
 }
}
document.addEventListener('input',e=>{if(e.target.id==='searchTerm')runLocal()})
document.addEventListener('keydown',e=>{
 if(e.target.id==='searchTerm'&&e.key==='Enter'){
  e.preventDefault()
  if(finderState().items.length===1)discoverAction('discoverPick','0')
  else runLocal()
 }
})

