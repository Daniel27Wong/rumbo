
'use strict'
const portable=document.documentElement.hasAttribute('data-portable')
const hosted=!portable&&/^https?:$/.test(location.protocol)
const homeScreen=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches
const iosBrowser=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
const installState={phase:'checking',protected:false}
if(hosted){
 const manifest=document.createElement('link')
 manifest.rel='manifest'
 manifest.href='./rumbo.webmanifest'
 document.head.append(manifest)
}
function installMessage(){
 if(!hosted)return ''
 const {phase,count,total,protected:saved}=installState
 if(phase==='shortcut')return `<strong>Añade Rumbo a tu iPhone</strong><p>En Safari toca Compartir → Añadir a pantalla de inicio. Activa «Abrir como app web» si aparece. Abre el icono de Rumbo con internet para guardar los mapas. Haz tus cambios desde el icono.</p>`
 if(phase==='ready')return `<strong>${icon('CircleCheck',18)} Lista sin conexión</strong><p>App y mapas incluidos · ${total} archivos comprobados. ${saved?'Almacenamiento persistente activo.':'El dispositivo puede liberar espacio. Conserva copias de tus fotos y reservas.'}</p>`
 if(phase==='unsupported')return `<strong>Esta vista necesita una conexión</strong><p>Abre la dirección HTTPS privada desde Safari y añade Rumbo a la pantalla de inicio.</p>`
 if(phase==='failed')return `<strong>Descarga incompleta</strong><p>Comprueba tu conexión a internet y revisa el espacio disponible. Podrás reanudar la descarga.</p>${btn('pwaRetry','RefreshCw','Reintentar','','outline')}`
 return `<strong>Preparando Rumbo sin conexión${total?' · '+Math.floor(count*100/total)+' %':''}</strong><p>Deja abierta la app y mantén la conexión a internet. La primera descarga ocupa unos 86 MB.</p><progress ${total?`value="${count}" max="${total}"`:''}></progress>`
}
function displayInstall(phase,count,total){
 Object.assign(installState,{phase,count,total})
 const panel=$('#install'),details=$('#pwaDetails')
 if(details)details.innerHTML=installMessage()
 panel.hidden=phase==='ready'&&sessionDismissed
 panel.dataset.phase=phase
 panel.innerHTML=`<div class="appInstall"><div>${installMessage()}</div>${phase==='ready'?btn('pwaDismiss','X','','','','Ocultar aviso'):''}</div>`
 if($('#downloadSummary'))updateDownloads()
}
let sessionDismissed=false,installTimer
function watchInstall(){
 clearTimeout(installTimer)
 installTimer=setTimeout(()=>displayInstall('failed'),90000)
}
async function startInstall(){
 if(!hosted)return
 if(!window.isSecureContext||!navigator.serviceWorker||!window.caches)return displayInstall('unsupported')
 if(iosBrowser&&!homeScreen)return displayInstall('shortcut')
 displayInstall('checking')
 watchInstall()
 try{
  const sw=navigator.serviceWorker
  if(navigator.storage?.persist)navigator.storage.persist().then(saved=>{installState.protected=saved}).catch(()=>{})
  const reg=await sw.register('./sw.js',{scope:'./',updateViaCache:'none'})
  const check=()=>{
   const installing=reg.installing
   if(installing){
    watchInstall()
    installing.addEventListener('statechange',()=>{
     if(installing.state==='redundant'&&!reg.installing){
      clearTimeout(installTimer)
      displayInstall('failed')
     }
    })
   }else if(reg.active?.state==='activated')reg.active.postMessage('verify-rumbo')
  }
  reg.addEventListener('updatefound',check)
  check()
 }catch{
  if(navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage('verify-rumbo')
  else{clearTimeout(installTimer);displayInstall('failed')}
 }
}
if(hosted&&navigator.serviceWorker){
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.origin!==location.origin||!['progress','ready','failed'].includes(e.data?.rumbo))return
  const {rumbo,count,total}=e.data
  if(rumbo==='ready'&&navigator.serviceWorker.controller&&e.source!==navigator.serviceWorker.controller)return
  clearTimeout(installTimer)
  if(rumbo==='progress')watchInstall()
  displayInstall(rumbo,count,total)
 })
 navigator.serviceWorker.addEventListener('controllerchange',()=>navigator.serviceWorker.controller?.postMessage('verify-rumbo'))
}
function retryInstall(){
 box.close()
 sessionDismissed=false
 startInstall()
}

