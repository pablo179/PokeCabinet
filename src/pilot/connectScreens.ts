// El piloto comparte los controladores de transición de la versión estable.
// Los bloques de presentación reemplazados no se ejecutan dos veces.
export function connectScreens(source: string) {
  let html = source
  function replace(start: string, end: string, code: string) {
    const from = html.indexOf(start)
    const until = html.indexOf(end, from + start.length)
    if (from < 0 || until < 0) throw Error('Revisa la pantalla ' + start)
    html = html.slice(0, from) + code + '\n' + html.slice(until)
  }
  replace('<header>', '<script>', '<header></header><script src="./firebase.js"></script>')
  replace('<aside>', '<main', '<aside></aside>')
  replace('<nav>', '</nav>', '<nav>')
  html = html
    .replace('<script src="./firebase.js"></script><script>', '<script>')
    .replace(
      'applyTheme()\nsystemTheme.addEventListener',
      'FB.views.shell()\napplyTheme()\nsystemTheme.addEventListener',
    )
  html = html.replace("'use strict'\nconst $=", "'use strict'\nFB.views.toolbar()\nconst $=")
  replace(
    'const deckArt=',
    '  try{\n   const provider=',
    'function loginScreen(){FB.views.login(async()=>{',
  )
  html = html.replace('e.code)}\n }\n}', 'e.code)}\n })\n}')
  html = html.replace(
    'const updated={id:gid,name,',
    'const updated={id:gid,name,energy:group(id)?.energy??{},',
  )
  replace(" $('account').textContent=user?.email", ' statusPWA()', '')
  replace("$('logout').onclick=()=>{", ' if(busy||pending)return alert(', 'function logout(){')
  replace(
    'const standalone=()',
    '</script></html>',
    `
function statusPWA(){
 const user=auth.currentUser
 FB.views.sync({signedIn:!!user,email:user?.email,error:problem,pending,busy,fromCache,logout})
}
window.addEventListener('online',statusPWA)
window.addEventListener('offline',statusPWA)
statusPWA()
`,
  )
  replace(
    'function render(){',
    'function popup(',
    `
function screenActions(id){
 return {go,edit,download:exportJSON,restore:importJSON,saveEnergy(energy){
 const next=structuredClone(state)
 next.groups.find(g=>g.id===id).energy=energy
 save(next,'Energías básicas actualizadas',render)
 }}
}
function render(){
 $('home').className=screen==='add'?'':'active'
 if(screen==='add'&&state.groups.length){
 if(!$('entry'))return register()
 preview();destinationPanel();return
 }
 if(screen==='inventory')return inventory()
 if(screen==='group')return detail()
 FB.views.home({state,adding:screen==='add',actions:screenActions()})
 showValue()
}
`,
  )
  replace(
    ' const settings=groupSettings(group(id))',
    " const name=$('title').value.trim()",
    `
 FB.views.editor({group:group(id),remove:()=>{modal.close();confirmGroupDeletion(id)},cancel:()=>modal.close(),submit:()=>{
`,
  )
  replace(' })\n if(id){\n  modal.insertAdjacentHTML', 'function merge(data,row)', ' }})\n}')
  replace(
    ' const summary=single?',
    " }catch{alert('No se pudo leer",
    `
 FB.views.restore({name:file.name,groups:restored.groups.length,quantity:data.totalQuantity,
 single:single?restored.groups[0].name:undefined,previous:state.groups.length+' grupos actuales y sus '+count(total(state.rows)),
 cancel:()=>modal.close(),submit:()=>save(next,'Importación completada',()=>go('home'),null,!single)})
`,
  )
  replace('function popup(', 'const deckFormats=', '')

  replace('function deckStatus(', 'function confirmGroupDeletion(', '')
  replace(
    'function setupFilters(',
    'function activeGroup(',
    'function setupFilters(data,list){FB.views.filter(data,viewOptions,list)}',
  )
  replace(
    " popup('Eliminar grupo',",
    ' const next=FB.removeGroup',
    ' FB.views.remove({group:g,groups:state.groups,quantity:total(items),cancel:()=>modal.close(),submit:()=>{',
  )
  replace(
    " save(next,'Grupo eliminado'",
    'function edit(',
    " save(next,'Grupo eliminado',()=>go('home'))\n }})\n}",
  )
  replace(
    ' const body=sources.map(',
    'const energyTypes=[',
    `
 FB.views.batch({groups:state.groups,exclude:current,sources,cancel:()=>modal.close(),transfer:(moves,dest)=>{
 const next=FB.transfer(state,moves,dest)
 save(next,count(total(moves))+' → '+group(dest).name,render)
 }})
}
`,
  )
  replace(
    " popup(move?'Mover copias'",
    " const n=$('amount').valueAsNumber",
    ' FB.views.adjust({card:r,groups:state.groups,move,cancel:()=>modal.close(),submit:()=>{',
  )
  replace(
    " save(next,move?'Copias trasladadas'",
    'const expansionList=',
    " save(next,move?'Copias trasladadas':'Cantidad actualizada',()=>refreshCard(r))\n }})\n}",
  )
  replace(
    'const energyTypes=[',
    'function mountCards(items)',
    `
function detail(){
 const g=group(current),items=rows(current)
 FB.views.groupPage({group:g,items,actions:screenActions(current)})
 deckReview.mount(g,items)
 showValue()
 mountCards(items)
}
function drawCards(data,general,location){
 FB.views.cards({data,move:moveSelection,location,adjust:r=>{if(!busy)adjust(r,true)},open:(r,controls)=>{if(!busy)showCard(r,controls,location)},entries:FB.views.filtered(data,viewOptions),size:data.length,general,price:priceLine,change:(r,qty)=>{
 if(busy||!state.rows.includes(r))return
 if(!qty&&r.qty===1&&!confirm('¿Retirar la última copia de '+(r.name||r.code+' '+r.number)+' de este grupo?'))return
 save(FB.setQuantity(state,r,qty),'Cantidad actualizada',()=>refreshCard(r))
 }})
}
`,
  )
  replace(
    'function mountCards(items)',
    'function cardAction(',
    'function mountCards(items){\n setupFilters(items,()=>drawCards(items,false))\n}',
  )
  replace(
    ' const cards=FB.inventoryCards(state)',
    ' function openLocation(b){',
    `
 const cards=FB.inventoryCards(state)
 FB.views.inventoryPage({state,distinct:cards.length,back:()=>go('home')})
 showValue()
 setupFilters(cards,()=>drawCards(cards,true,openLocation))
`,
  )
  replace(" $('list').onclick=e=>{", 'async function showCard(', '}')
  replace(
    'async function showCard(',
    'function adjust(r,move)',
    `
function showCard(r,controls,openLocation){
 const viewer=$('viewer'),index=controls.querySelector('[data-card]')?.dataset.card
 FB.views.viewer(viewer,{card:r,catalog,cardDetails,hasPrice:()=>!!priceFor(r.key),close:()=>viewer.close(),
 locate:openLocation?button=>{button.dataset.card=index;openLocation(button)}:undefined,
 adjust:(step,move)=>cardAction(rows(r.group).find(item=>item.key===r.key),{dataset:{step,move}}),
 price:full=>priceLine(r.key,full),store:(pricing,fresh)=>{
 const cached=savePrice(r.key,pricing,fresh)
 if(!cached)return false
 for(const el of document.querySelectorAll('.unitPrice'))if(el.dataset.key===r.key)el.textContent=priceLine(r.key)
 showValue()
 return true
 }})
}
`,
  )
  replace(
    'function showValue(',
    'function estimate(',
    `
function showValue(){
 if(!state)return
 const global=!current||screen==='inventory'
 const value=global&&sharedValue||valuation(global?state.rows:rows(current),state.rev)
 FB.views.estimate({value,global,shared:!!sharedValue,stale:global&&!!sharedValue&&value.rev!==state.rev})
}
`,
  )
  replace('function estimate(', 'const {cardDetails,catalog}', '')
  replace(
    ' app.innerHTML=`<div class="entryLayout"',
    " $('dest').onchange=",
    ' FB.views.registration({state,destination})',
  )
  return html.replace(/app\.textContent=(.*)/g, 'FB.views.message($1)')
}

// Se preservan el análisis local, las reimpresiones y las consultas de la versión estable.
export function connectDeck(source: string) {
  const original = source.replaceAll('\r\n', '\n')
  const start = original.indexOf('  container.innerHTML=')
  const end = original.indexOf('  async function run(force)', start)
  if (start < 0 || end < 0) throw Error('Revisa la integración del informe de mazo')
  return (
    original.slice(0, start) +
    `
  function paint(){FB.views.deck(container,{report:analyze(g,items),format})}
  paint()
  const button=$('runReview'),progress=$('reviewProgress')
` +
    original
      .slice(end)
      .replace('paint();run(false)', 'run(false)')
      .replace(
        'queue.length+pending.length-size+pending.length-size',
        'queue.length+pending.length-size',
      )
  )
}
