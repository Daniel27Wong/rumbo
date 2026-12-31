
// Schematic regional overview. Geometry drawn for the demo, not for navigation.
function atlas(stays){
 const locations={barcelona:[227,168],roma:[422,155],lisboa:[52,234],madrid:[142,194],parís:[242,18],valencia:[183,212],sevilla:[112,247],porto:[64,185],milán:[376,76],nápoles:[459,176]}
 const points=stays.map(s=>locations[s.name.toLowerCase()])
 if(!points.length||!points.every(Boolean)||new Set(points).size!==points.length){
  return '<div class="schema">'+stays.map((s,i)=>`<button data-a="stay" data-id="${s.id}"><b>${i+1}</b>${esc(s.name)}${icon('ChevronRight')}</button>`).join('')+'</div>'
 }
 const connections=points.slice(1).map(([x,y],i)=>{
  const [a,b]=points[i],h=Math.abs(x-a)*.37
  const cx=(x+a)/2,cy=(y+b)/2+(x>a?-h:h)
  return `<path d="M${a} ${b} Q${cx} ${cy} ${x} ${y}" fill="none" stroke="#245369" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="4 7"/>
  <g transform="translate(${cx},${(cy+(y+b)/2)/2}) rotate(${Math.atan2(y-b,x-a)*180/Math.PI+45}) scale(1.04) translate(-12 -12)" fill="#255168" stroke="#255168" stroke-width="1.7">${icons.Plane}</g>`
 }).join('')
 return `<svg viewBox="0 0 508 317" role="img" aria-label="Esquema de la ruta" class="world">
 <rect width="508" height="317" fill="#b3e0ea"/>
 <g fill="#f9f4df" stroke="#98cad1" stroke-width="1.4" stroke-linejoin="round">
 <path d="M-20 -5H530V169L498 149L477 131L466 106L448 88L444 81L442 94L437 100L430 82L409 76L402 90L398 98L418 112L425 128L449 146L461 145L458 152L480 163L493 178L486 183L468 168L464 177L469 190L476 194L473 202L465 202L462 218L450 222L456 205L448 184L441 183L438 172L415 156L398 137L383 129L379 106L361 96L349 101L342 115L327 115L311 129L296 126L283 115L277 122L265 118L252 127L252 144L243 159L225 170L207 175L206 181L181 203L190 216L177 225L171 240L151 242L132 254L110 254L99 267L88 259L84 248L64 248L48 251L56 226L49 226L46 232L42 227L52 208L56 203L67 182L68 155L63 147L65 137L79 125L94 126L110 131L130 128L149 134L163 132L174 139L190 132L197 109L197 97L203 94L194 77L182 74L185 62L167 57L152 42L132 35L149 23L175 29L179 8L192 10L196 20L214 15L232 4L234 -6Z"/>
 <path d="M383 132L385 148L380 163L372 155L371 144L381 137Z M369 170L380 167L385 179L383 198L372 206L367 193L361 188Z M406 226L420 222L443 221L438 235L442 245L428 243L410 234Z M231 206L243 196L251 199L243 209Z M259 193L269 195L266 199Z M214 219L218 216L216 223Z"/>
 <path d="M0 322L46 307L68 300L95 271L113 276L132 274L159 282L189 272L203 276L228 265L259 261L275 251L314 254L343 247L364 260L378 259L368 269L379 278L369 290L376 319Z"/>
 </g>
 <g fill="none" stroke="#ded4b7" stroke-width="1.6"><path d="M69 161L97 158L106 167L93 179L94 194L82 203L88 213L77 227L81 242L79 248 M177 137L187 143L201 142L227 154L251 146 M339 115L329 95L335 87L327 77L345 58L364 63L381 51L394 58L412 46L438 61L444 81 M327 77L315 71L312 57L343 30L378 34L387 49 M343 30L326 16L315 -3 M389 48L394 24L461 16L458 46L438 61"/></g>
 <g font-size="12" text-anchor="middle" font-weight="600" letter-spacing="2" fill="#928f79"><text x="246" y="81">FRANCIA</text><text x="146" y="186">ESPAÑA</text><text x="428" y="120">ITALIA</text><text x="257" y="295">ARGELIA</text></g>
 <text x="258" y="246" fill="#5896a5" font-family="Georgia" font-style="italic" font-size="14">Mediterráneo</text>
 ${connections}
 ${points.map(([x,y],i)=>`<g transform="translate(${x} ${y})" data-a="stay" data-id="${stays[i].id}" style="cursor:pointer"><circle r="17" fill="#ec5738" stroke="#fff" stroke-width="3"/><text font-size="16" font-weight="700" fill="white" text-anchor="middle" y="6">${i+1}</text><text text-anchor="middle" font-size="18" font-weight="700" fill="#153849" stroke="white" paint-order="stroke" stroke-width="4" y="${i===1?37:-26}">${esc(stays[i].name)}</text></g>`).join('')}</svg>`
}

