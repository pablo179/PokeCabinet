// Reglas para construcción de mazos. Los datos de la API son indicios por impresión.
const deckReview=(()=>{
 const retryAfter=new Map(),stored=new Map(),namespace='cartadex.rules.v1.'
 const marks=['H','I','J']
 const rulesDate='2026-12-23'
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
  const flags=FB.specialFlags(card)
  return {id,name,language,category,stage,trainerType,energyType,rarity,suffix,regulationMark,evolveFrom,legal,flags,checkedAt:new Date().toISOString()}
 }
 function capture(key,card,language){
  if(!card?.category||!card.set?.id||!card.name)return
  const previous=read(key)
  if(!previous||previous.language!=='en'&&language==='en')write(key,metadata(card,language))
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
 // Resolver los ajustes al invocar: la aplicación los define después de este script.
 function analyze(g,items){
  return FB.analyze(g,items,{read,eligibility,bannedPrint,deckFormats,count,rulesDate})
 }
 const clean=text=>norm(text||'').replace(/[’‘]/g,"'")
 // Solo el servicio conoce el resultado de la búsqueda y el texto de las impresiones.
 // Una consulta fallida no confirma que falten reimpresiones. Una coincidencia requiere revisión.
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
  let report=analyze(g,items)
  const {format}=report
  let busy=false
  const onRefresh=()=>run(true)
  function render(progress){
   FB.views.deck(container,{report,busy,progress,onRefresh})
  }
  async function run(force){
   if(busy)return
   const pending=items.filter(r=>force||!resolved(read(r.key),format)&&!(format&&read(r.key)?.language==='en'&&bannedPrint(r,format)))
   const queue=pending.filter(r=>force||!(retryAfter.get(r.key)>Date.now()))
   if(!navigator.onLine){return render('Sin conexión. Se usan los datos guardados.')}
   if(!queue.length){return render(pending.length?'Algunas consultas fallaron. Pulsa Actualizar validación para reintentar.':items.length?'Datos locales disponibles.':'Agrega cartas para consultar TCGdex.')}
   busy=true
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
   function showProgress(){render('Consultando fichas: '+done+'/'+size)}
   showProgress()
   async function worker(){
    while(queue.length&&container.isConnected&&navigator.onLine){
     const r=queue.shift()
     try{await update(r,format,get);retryAfter.delete(r.key)}catch{failed++;retryAfter.set(r.key,Date.now()+60000)}
     done++
     if(container.isConnected){if(done%5===0)report=analyze(g,items);showProgress()}
    }
   }
   await Promise.all([worker(),worker(),worker()])
   if(!container.isConnected)return
   busy=false
   failed+=queue.length+pending.length-size
   report=analyze(g,items)
   render(failed?'Sin actualizar: '+failed+' de '+pending.length+'. Se conservan las fichas anteriores si existen.':'Se actualizaron '+done+' fichas.')
  }
  return run(false)
 }
 return {analyze,mount,read,capture}
})()
