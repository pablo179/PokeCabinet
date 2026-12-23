// Reglas para construcción de mazos. Los datos de la API son indicios por impresión.
const deckReview=(()=>{
 const retryAfter=new Map(),stored=new Map(),namespace='cartadex.rules.v1.'
 const vintageAce={bw7:[137,138,139,140],bw8:[128,129,130],bw9:[107,108],bw10:[92,93,94,95]}
 const marks=['H','I','J']
 const rulesDate='2026-12-23'
 const headings=['Pokémon básicos','Pokémon Fase 1','Pokémon Fase 2','Otros Pokémon','Objetos','Partidarios','Herramientas','Estadios','Otros Entrenadores','Energías básicas','Energías especiales','Sin clasificar']
 function read(key){
  if(!stored.has(key)){
   try{
    const item=JSON.parse(localStorage.getItem(namespace+key))
    if(item?.id&&item.category)stored.set(key,item)
   }catch{}
  }
  return stored.get(key)
 }
 function write(key,item){
  stored.set(key,item)
  try{localStorage.setItem(namespace+key,JSON.stringify(item))}catch{}
 }
 function metadata(card,language){
  const {id,name,category,stage,trainerType,energyType,rarity,suffix,regulationMark,evolveFrom,legal}=card
  const flags=[]
  if(/ace spec/i.test(rarity)||vintageAce[card.set.id]?.includes(Number(card.localId)))flags.push('ACE SPEC')
  if(/radiant rare/i.test(rarity)||/^Radiant /i.test(name)&&category==='Pokemon'&&/rare/i.test(rarity)&&/^(swsh|swshp)/.test(id))flags.push('Radiant')
  if(/[◇♢]/.test(name)||/prism star/i.test(rarity))flags.push('Prism Star')
  return {id,name,language,category,stage,trainerType,energyType,rarity,suffix,regulationMark,evolveFrom,legal,flags,checkedAt:new Date().toISOString()}
 }
 function capture(key,card,language){
  if(!card?.category||!card.set?.id||!card.name)return
  const previous=read(key)
  if(!previous||previous.language!=='en'&&language==='en')write(key,metadata(card,language))
 }
 function classify(m){
  if(m?.category==='Pokemon'){
   if(!m.stage)return 11
   return ({Basic:0,Stage1:1,Stage2:2})[m.stage]??3
  }
  if(m?.category==='Trainer')return ({Item:4,Supporter:5,Tool:6,Stadium:7})[m.trainerType]??8
  if(m?.category==='Energy')return m.energyType==='Basic'?9:m.energyType==='Special'?10:11
  return 11
 }
 function eligibility(m,format){
  if(!m)return 'unknown'
  const legal=m.legal?.[format]
  if(format==='standard'&&m.regulationMark){
   if(/^[A-G]$/.test(m.regulationMark))return legal===true?'conflict':'out'
   if(marks.includes(m.regulationMark)&&legal===false)return 'conflict'
  }
  return legal===true?'in':legal===false?'out':'unknown'
 }
 function analyze(g,items){
  const {kind,format}=groupSettings(g)
  const values=headings.map(()=>0),basicEnergy=energyCount(g)
  values[9]=basicEnergy
  const size=total(items)+basicEnergy
  const copies=new Map(),prisms=new Map(),checks=[],unresolved=[],unknownNames=[],sources=[]
  const aces=[],radiants=[],banned=[],rotation=[],review=[],matches=[],unknownStage=[]
  function result(rule,status,message){checks.push({rule,status,message})}
  function collect(map,key,label,qty){
   let record=map.get(key)||{label,qty:0}
   record.qty+=qty;map.set(key,record)
  }
  for(const r of items){
   const m=read(r.key),label=[r.name||m?.name,r.code,r.number].filter(Boolean).join(' ')
   const bucket=classify(m)
   values[bucket]+=r.qty
   if(!m||bucket===11||m.language!=='en')unresolved.push(label)
   if(!m||m.category==='Pokemon'&&!m.stage)unknownStage.push(label)
   if(m)sources.push(m.checkedAt)
   const name=norm(m?.name||r.name||'')
   if(!name)unknownNames.push(label)
   else if(bucket!==9)collect(copies,name,r.name||m.name,r.qty)
   if(m?.flags?.includes('ACE SPEC'))aces.push(r)
   if(m?.flags?.includes('Radiant'))radiants.push(r)
   if(m?.flags?.includes('Prism Star'))collect(prisms,name,r.name||m.name,r.qty)
   if(kind!=='official')continue
   if(bannedPrint(r,format)){banned.push(label);continue}
   if(bucket===9)continue
   const eligible=eligibility(m,format)
   if(eligible==='in')continue
   if(eligible==='unknown'||eligible==='conflict'){
    review.push(label+' · '+(eligible==='conflict'?'Datos de regulación contradictorios':'Legalidad sin confirmar'))
    continue
   }
   const reprint=m.reprints?.[format]
   if(reprint?.equivalent){
    matches.push(label+' → '+reprint.equivalent)
   }else if(reprint?.candidates?.length){
    review.push(label+' · Posible reimpresión: '+reprint.candidates.join(', ')+'. Compara el texto y las erratas.')
   }else if(reprint?.complete&&format==='standard'&&/^[A-G]$/.test(m.regulationMark||'')){
    rotation.push(label+' · Marca '+m.regulationMark+' fuera de rotación. Sin reimpresión vigente localizada.')
   }else if(reprint?.complete&&format==='expanded'&&/^(base|gym|neo|ecard|ex\d|dp\d|pl\d|hgss|col1)/i.test(m.id)){
    rotation.push(label+' · Anterior a Blanco y Negro. Sin reimpresión localizada.')
   }else review.push(label+' · TCGdex indica que esta impresión no es legal. Revisa reimpresiones y excepciones.')
  }
  const remaining=Math.abs(60-size)
  result('Tamaño',size===60?'ok':'error',size+'/60'+(remaining?' · '+(size<60?(remaining===1?'Falta ':'Faltan '):(remaining===1?'Sobra ':'Sobran '))+count(remaining):' · Cantidad completa'))
  const excessive=[...copies.values()].filter(x=>x.qty>4)
  result('Copias por nombre',excessive.length?'error':unknownNames.length?'warning':'ok',
   excessive.length?excessive.map(x=>x.label+' ×'+x.qty).join(', ')+' · Máximo general de 4':unknownNames.length?'Hay cartas sin nombre':'Dentro del límite general de 4')
  result('Pokémon básico',values[0]?'ok':unknownStage.length?'warning':'error',values[0]?values[0]+' en el mazo':unknownStage.length?'Faltan datos para comprobar el mínimo':'Falta al menos un Pokémon básico')
  for(const [rule,list] of [['ACE SPEC',aces],['Pokémon Radiante',radiants]]){
   const n=total(list)
   result(rule,n>1?'error':unresolved.length?'warning':'ok',n+'/1'+(n?' · '+list.map(r=>(r.name||r.code+' '+r.number)+' ×'+r.qty).join(', '):'')+(n<=1&&unresolved.length?' · Revisión parcial':''))
  }
  const repeated=[...prisms.values()].filter(x=>x.qty>1)
  result('Estrella Prisma',repeated.length?'error':unresolved.length?'warning':'ok',repeated.length?repeated.map(x=>x.label+' ×'+x.qty).join(', ')+' · Máximo de 1 por nombre':unresolved.length?'Revisión parcial':'Máximo de 1 por nombre')
  if(kind==='official'){
   const title=deckFormats[format]
   result('Prohibiciones',banned.length?'error':'ok',banned.length?'Prohibida en '+title+': '+banned.join(', '):'Sin coincidencias en la lista de '+title)
   for(const line of rotation)result(title,'error',line)
   for(const line of review)result(title,'warning',line)
   for(const line of matches)result('Reimpresión','warning',line+' · Mismo nombre y efecto en inglés. Confirma la equivalencia.')
   if(!banned.length&&!rotation.length&&!review.length&&!matches.length)result(title,'ok','Sin otras incidencias detectadas')
  }
  if(unresolved.length)result('Datos incompletos','warning',unresolved.join(', '))
  const errors=checks.filter(c=>c.status==='error').length,warnings=checks.filter(c=>c.status==='warning').length
  return {group:g.name,kind,format,total:size,composition:Object.fromEntries(headings.map((h,i)=>[h,values[i]])),rulesDate,oldestLookup:sources.sort()[0]||null,errors,warnings,checks}
 }
 const clean=text=>norm(text||'').replace(/[’‘]/g,"'")
 async function reprints(card,format,get){
  const list=await get('cards?name='+encodeURIComponent('eq:'+card.name)+'&legal.'+format+'=true')
  if(!Array.isArray(list))throw Error()
  const candidates=list.filter(c=>c.id!==card.id&&clean(c.name)===clean(card.name)).map(c=>c.id)
  const info={candidates:candidates.slice(0,4),complete:true}
  if(card.category==='Pokemon'||!card.effect)return info
  for(const id of info.candidates){
   const other=await get('cards/'+encodeURIComponent(id))
   if(other&&other.legal?.[format]===true&&clean(other.name)===clean(card.name)&&other.category===card.category&&other.trainerType===card.trainerType&&other.energyType===card.energyType&&clean(other.effect)===clean(card.effect)&&metadata(other,'en').flags.join()===metadata(card,'en').flags.join()){
    info.equivalent=id;break
   }
  }
  return info
 }
 function resolved(m,format){
  return m?.language==='en'&&(!format||eligibility(m,format)!=='out'||m.reprints?.[format]?.complete)
 }
 async function update(r,format,get){
  const [num,denom]=r.number.split('/')
  const old=read(r.key)
  let card
  if(old?.id)card=await get('cards/'+encodeURIComponent(old.id))
  if(!card){
   let sets=await get('sets?abbreviation.official='+encodeURIComponent('eq:'+r.code))
   if(denom)sets=sets?.filter(s=>Number(denom)===s.cardCount?.official)
   if(sets?.length!==1)throw Error()
   const path='sets/'+encodeURIComponent(sets[0].id)+'/'
   for(const n of new Set([num,num.replace(/^0+(?=\d)/,''),num.toLowerCase()])){
    card=await get(path+encodeURIComponent(n))
    if(card)break
   }
  }
  if(!card?.name||!card.category||cardKey(r.code,norm(card.localId))!==r.key||denom&&card.set?.cardCount?.official&&Number(denom)!==card.set.cardCount.official)throw Error()
  const m=metadata(card,'en')
  m.reprints={...old?.reprints}
  if(format&&eligibility(m,format)==='out'&&!bannedPrint(r,format)){
   try{m.reprints[format]=await reprints(card,format,get)}
   catch(e){if(!old)write(r.key,m);throw e}
  }
  write(r.key,m)
 }
 function mount(g,items){
  const container=$('deckReview')
  if(!container)return
  const format=groupSettings(g).format
  container.innerHTML='<details id="deckChecks"><summary></summary><div class="report"></div></details><details id="composition"><summary>Composición del mazo</summary><div class="report"></div></details>'
  const checks=$('deckChecks'),composition=$('composition')
  const summary=checks.querySelector('summary'),content=checks.querySelector('.report')
  content.innerHTML='<button type="button" class="primary" id="runReview">Actualizar validación</button><small id="reviewProgress" role="status"></small><div id="reviewRows"></div><small>Revisión orientativa. Las excepciones impresas y las erratas pueden cambiar el resultado. '+(format?'<a href="https://www.pokemon.com/us/pokemon-tcg-banned-card-list/" target="_blank" rel="noopener noreferrer">Prohibiciones</a> y reglas locales del 23/12/2026. Actualizar consulta TCGdex, sin cambiar la lista local.':'El juego informal omite rotación y prohibiciones.')+'</small>'
  const button=$('runReview'),progress=$('reviewProgress'),list=$('reviewRows')
  function paint(){
   const report=analyze(g,items)
   const {errors,warnings,oldestLookup,checks:lines}=report
   const stateLabel=errors?'error':warnings?'warning':'ok'
   const counts=[errors?errors+(errors===1?' error':' errores'):'',warnings?warnings+(warnings===1?' aviso':' avisos'):''].filter(Boolean).join(' · ')
   summary.innerHTML='Validación <span class="tag '+stateLabel+'">'+(counts||'Sin incidencias')+'</span>'
   list.innerHTML=lines.filter(c=>c.status!=="ok").sort((a,b)=>['error','warning','ok'].indexOf(a.status)-['error','warning','ok'].indexOf(b.status)).map(c=>
    '<div class="check"><b class="'+c.status+'">'+({error:'Error',warning:'Revisar'})[c.status]+'</b><div><strong>'+esc(c.rule)+'</strong><br>'+esc(c.message)+'</div></div>').join('')+
    (oldestLookup?'<small>Consulta más antigua: '+esc(new Date(oldestLookup).toLocaleDateString('es-MX'))+'</small>':'')
   composition.querySelector('.report').innerHTML=Object.entries(report.composition).filter(([k,n])=>n||!['Otros Pokémon','Otros Entrenadores','Sin clasificar'].includes(k)).map(([k,n])=>'<div class="row"><span>'+k+'</span><b>'+n+'</b></div>').join('')+'<div class="row total"><strong>Total</strong><b>'+report.total+'</b></div>'
  }
  async function run(force){
   if(button.disabled)return
   const pending=items.filter(r=>force||!resolved(read(r.key),format)&&!(format&&read(r.key)?.language==='en'&&bannedPrint(r,format)))
   const queue=pending.filter(r=>force||!(retryAfter.get(r.key)>Date.now()))
   if(!navigator.onLine){progress.textContent='Sin conexión. Se usan los datos guardados.';return}
   if(!queue.length){progress.textContent=pending.length?'Algunas consultas fallaron. Pulsa Actualizar validación para reintentar.':items.length?'Datos locales disponibles.':'Agrega cartas para consultar TCGdex.';return}
   button.disabled=true
   let done=0,failed=0
   const requests=new Map()
   const get=path=>{
    if(!requests.has(path)){
     const controller=new AbortController()
     const timeout=setTimeout(()=>controller.abort(),9000)
     requests.set(path,catalog('en/'+path,controller.signal,true).finally(()=>clearTimeout(timeout)))
    }
    return requests.get(path)
   }
   const size=queue.length
   function showProgress(){progress.textContent='Consultando fichas: '+done+'/'+size}
   showProgress()
   async function worker(){
    while(queue.length&&container.isConnected&&navigator.onLine){
     const r=queue.shift()
     try{await update(r,format,get);retryAfter.delete(r.key)}catch{failed++;retryAfter.set(r.key,Date.now()+60000)}
     done++
     if(container.isConnected){showProgress();if(done%5===0)paint()}
    }
   }
   await Promise.all([worker(),worker(),worker()])
   if(!container.isConnected)return
   button.disabled=false
   failed+=queue.length+pending.length-size+pending.length-size
   progress.textContent=failed?'Sin actualizar: '+failed+' de '+pending.length+'. Se conservan las fichas anteriores si existen.':'Se actualizaron '+done+' fichas.'
   paint()
  }
  button.onclick=()=>run(true)
  paint();run(false)
 }
 return {analyze,mount,read,capture}
})()
