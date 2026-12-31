
'use strict'
const interfaceKey='rumbo.interface.v1'
const themes=matchMedia('(prefers-color-scheme: dark)')
const choices={
 theme:[['auto','Sistema','SunMoon'],['light','Claro','Sun'],['dark','Oscuro','Moon']],
 hour:[['24','24 horas'],['12','12 horas']],
 start:[['last','Último viaje'],['home','Mis viajes']],
 glass:[['on','Transparente'],['off','Sólido']]
}
const preferences={theme:'auto',hour:'24',start:'last',glass:'on'}
try{
 const stored=JSON.parse(localStorage.getItem(interfaceKey))
 for(const k of Object.keys(choices))if(choices[k].some(([value])=>value===stored?.[k]))preferences[k]=stored[k]
}catch{}
const darkInterface=()=>preferences.theme==='dark'||(preferences.theme==='auto'&&themes.matches)
function applyInterface(){
 const root=document.documentElement,dark=darkInterface()
 root.dataset.theme=dark?'dark':'light'
 root.dataset.glass=preferences.glass
 root.dataset.hour=preferences.hour
 document.querySelector('meta[name="theme-color"]').content=dark?'#0b1822':'#eff5f6'
}
applyInterface()
themes.addEventListener('change',()=>{
 if(preferences.theme==='auto'){
  applyInterface()
  if(document.querySelector('#miniMap,#streets'))render()
 }
})
function hoursInText(text){
 return String(text||'').replace(/\b(?:2[0-3]|[01]?\d):[0-5]\d\b/g,t=>localHour(t.padStart(5,'0')))
}
function choosePreference(k,value,control){
 if(!choices[k]?.some(([v])=>v===value))return
 preferences[k]=value
 applyInterface()
 try{localStorage.setItem(interfaceKey,JSON.stringify(preferences))}
 catch{toast('El cambio se aplica solo durante esta sesión.')}
 for(const b of control.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===control))
 $('#sampleClock').textContent=localHour('21:30')
}
function switchGroup(k,label,symbol,note=''){
 return `<div class="preference"><div class="settingLabel">${icon(symbol,20)}${label}${note}</div>
 <div class="segmented" role="group" aria-label="${label}">${choices[k].map(([value,title,ic])=>`<button type="button" data-a="preference" data-id="${k}|${value}" aria-pressed="${preferences[k]===value}">${ic?icon(ic,17):''}${title}</button>`).join('')}</div></div>`
}
let previousView,previousScroll
function openPreferences(){
 if(view==='settings')return returnFromPreferences()
 previousView=view;previousScroll=scrollY
 view='settings';render(true)
}
function returnFromPreferences(){
 view=previousView||'home'
 render()
 window.scrollTo(0,previousScroll||0)
}
function preferencesPage(){
 const action=(a,n,title,small='')=>`<button class="prefRow" data-a="${a}">${icon(n,20)}<span>${title}${small?`<p>${esc(small)}</p>`:''}</span>${icon('ChevronRight',17)}</button>`
 return `<div class="prefsPage">
 ${btn('exitSettings','ChevronLeft','Volver','','link')}
 <h1>Ajustes</h1>
 <section class="card preferences">
 ${switchGroup('theme','Apariencia','SunMoon')}
 ${switchGroup('glass','Efecto de vidrio','Layers')}
 ${switchGroup('hour','Formato de hora','Clock3',`<output id="sampleClock">${localHour('21:30')}</output>`)}
 ${switchGroup('start','Al abrir Rumbo','House')}
 </section>
 <h2>Viajes y copias</h2>
 <section class="card preferences">${action('importTrip','FileUp','Importar viaje o copia')}
 ${trip?action('exportTrip','FileDown','Exportar viaje sin fotos',trip.name):''}
 ${trip&&!native?action('backupTrips','Save','Copia de todos los viajes','Incluye las fotos originales'):''}</section>
 <h2>En este dispositivo</h2>
 <section class="card preferences">${trip?action('download','CloudDownload','Mapas sin conexión',trip.name):''}
 ${trip?action('deviceCheck','ListChecks','Comprobar dispositivo'):''}
 ${hosted?action('checkUpdate','RefreshCw','Buscar actualización'):''}
 <div class="prefRow">${icon('Info',20)}<span>Rumbo <p>Versión 0.5 · Ajustes guardados en este dispositivo</p></span></div></section>
 </div>`
}
function tripPeriod(t){
 const starts=t.stays.map(s=>s.start),ends=t.stays.map(s=>s.end)
 if(t.flights?.length){starts.push(t.flights[0].departure.slice(0,10));ends.push(t.flights.at(-1).arrival.slice(0,10))}
 return starts.length?{start:starts.sort()[0],end:ends.sort().at(-1)}:null
}
function tripCover(t,index){
 const period=tripPeriod(t),ss=t.stays
 const image=ss.find(s=>stayArt(s)!=='cover')
 const count=new Set(ss.map(s=>fold(s.country))).size
 const when=period?span(period,true):'Sin fechas'
 const list=ss.map(s=>s.name).join(' · ')
 return `<button class="tripCover card" data-a="trip" data-id="${esc(t.id)}">
 <span class="scene">${index===0?landscape():`<img alt="" src="${poster(image?stayArt(image):'cover')}">`}</span>
 <span class="coverDate">${icon('CalendarDays',16)}${when}</span>
 <span class="coverCaption"><span><strong>${esc(t.name)}</strong>
 <span>${ss.length?`${nText(ss.length,'destino','destinos')} · ${nText(count,'país','países')}`:'Añadir primer destino'}</span></span>${icon('ArrowUpRight',23)}</span>
 ${ss.length?`<span class="coverRoute">${icon('Route',18)}<span>${esc(list)}</span></span>`:''}
 </button>`
}
function homePage(){
 if(!db.trips.length)return welcomeTravel()
 const sorted=[trip,...db.trips.filter(t=>t!==trip)]
 return `<div class="homeTitle"><h1>Mis viajes</h1>${btn('newTrip','Plus','Nuevo viaje','','primary')}</div>
 <div class="library ${sorted.length===1?'singleTrip':''}">${sorted.map(tripCover).join('')}</div>
 <div class="homeActions">${btn('importTrip','FileUp','Importar viaje','','link')}${!native?btn('backupTrips','Save','Crear copia','','link'):''}</div>`
}
function topBar(){
 document.querySelector('.settingsButton').setAttribute('aria-pressed',String(view==='settings'))
 document.querySelector('.brand').setAttribute('aria-current',view==='home'?'page':'false')
 document.documentElement.dataset.view=view
}
function initTopBar(){
 icons.SunMoon='<circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M12 3a9 9 0 0 0 0 18Z"/>'
 icons.Layers='<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>'
 icons.Gear='<path d="M10 2h4l.7 2.6 1.6.9 2.6-.7 2 3.4-1.9 2v3.6l1.9 2-2 3.4-2.6-.7-1.6.9L14 22h-4l-.7-2.6-1.6-.9-2.6.7-2-3.4 1.9-2v-3.6l-1.9-2 2-3.4 2.6.7 1.6-.9z"/><circle cx="12" cy="12" r="3.4"/>'
 document.querySelector('.settingsButton').innerHTML=icon('Gear',21)+'<span>Ajustes</span>'
}


// A coastal panorama shared by the itinerary and the latest trip on the shelf.
function landscape(){
 const trees=[[716,204,23],[782,212,53],[790,209,34],[856,195,43],[917,177,61],[945,182,72],[979,187,105]]
 const town=Array.from({length:34},(_,i)=>{
  const x=643+i*11,y=245-Math.round(26*Math.sin(i*.25)+i*2.5+11*Math.sin(i*13)),w=13+i%8,h=16+i%4*4
  return `<g transform="translate(${x} ${y})"><path fill="var(--wall${i%3})" d="M0 0h${w}v${h+35}H0z"/><path fill="var(--roof)" d="M-1 1l${w/2} -7  ${w/2+2} 7Z"/><path stroke="var(--window)" stroke-width="2.7" d="M4 6v4m6-4v4M4 16v4m6-4v4"/></g>`
 }).join('')
 return `<svg class="landscape" aria-hidden="true" viewBox="0 0 1000 380" preserveAspectRatio="xMidYMid slice">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--skytop)"/><stop offset="1" stop-color="var(--horizon)"/></linearGradient>
 <linearGradient id="lake" x2="0" y2="1"><stop stop-color="var(--water)"/><stop offset="1" stop-color="var(--deep)"/></linearGradient>
 <radialGradient id="lit"><stop stop-color="var(--sun)" stop-opacity=".57"/><stop offset="1" stop-color="var(--sun)" stop-opacity="0"/></radialGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0H1000V239H0z"/><circle fill="url(#lit)" cx="641" cy="112" r="160"/><circle fill="var(--sun)" cx="641" cy="112" r="43"/>
 <path fill="var(--mist)" d="M0 89 100 130 180 98 263 151 334 142 419 178 556 121 580 134 606 126 658 161 777 95 819 115 924 66 1000 135V247H0Z"/>
 <path fill="var(--ridge)" d="M0 58 128 123 204 142 260 175 331 170 387 187 451 199 563 208 680 171 767 119 801 128 854 114 924 76 1000 51V247H0Z"/>
 <path fill="var(--water)" d="M0 215H1000V380H0z"/><path fill="url(#lake)" d="M0 215H1000V380H0z"/>
 <path fill="var(--cape)" d="M0 124 116 158 167 154 255 194 395 227 323 235 50 243 0 239ZM1000 88 921 130 833 154 733 163 656 201 571 221 702 228 1000 223Z"/>
 ${Array.from({length:48},(_,i)=>`<path stroke="var(--sun)" stroke-opacity="${i%3===1?.55:.22}" stroke-width="${1+i%2}" d="M${i%3?620+Math.cos(i*5)*28:i*17} ${225+i*3}h${8+i%7*5}"/>`).join('')}
 <path fill="var(--coast)" d="M599 251q22-30 79-35l63-37 104-10 56-38 99-20v179l-298-31Z"/>
 <clipPath id="town-edge"><path d="M590 0H1000V272L810 250 720 240 620 258Z"/></clipPath>
 <g clip-path="url(#town-edge)">${town}</g>
 <path fill="var(--wall0)" d="M739 228v-65h14v65Z"/><path fill="var(--roof)" d="M737 163l9-23 9 23Z"/><path stroke="var(--window)" stroke-width="4" d="M746 167v9"/>
 <path fill="var(--coast)" d="M577 258 705 243 756 215 798 219 825 189 860 192 893 168 929 183 1000 135V337L900 307 831 293 793 276 682 262Z"/>
 ${trees.map(([x,y,h])=>`<path fill="var(--pine)" d="M${x} ${y+30}q-10 -10 0 -${h+30}q11 ${h+30} 0 ${h+30}"/>`).join('')}
 <path fill="var(--pine)" d="M0 159 79 185 130 212 207 239 290 277 356 290 254 300 111 291 0 303ZM745 380 816 343 892 322 951 237 1000 207V380Z"/>
 <g transform="translate(522 253)"><path fill="var(--sun)" d="M0 0V-56L-24 0Z"/><path fill="var(--wall2)" d="M3 0v-39L21 0Z"/><path fill="var(--pine)" d="M-29 4h57l-12 7h-36Z"/></g>
 <path stroke="var(--coast)" stroke-width="2" fill="none" stroke-linecap="round" d="M395 86q10-2 15 6 3-9 15-12M438 63q8 0 12 6 2-7 11-8M460 105q6-2 9 4 2-6 9-7"/>
 </svg>`
}


// Keep local date and time inputs native for editing, including the iOS wheel.
function timeFace(value){
 if(!value)return ''
 const [day,time]=value.split('T')
 return time?`${fmt(day)} ${day.slice(0,4)} · ${localHour(time)}`:localHour(day)
}
function updateTimeFace(event){
 if(event.target.matches('.timeBox input'))event.target.nextElementSibling.textContent=timeFace(event.target.value)
}
document.addEventListener('input',updateTimeFace)
document.addEventListener('change',updateTimeFace)

