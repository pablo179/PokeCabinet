import { connectScreens } from './connectScreens'
/**
 * Adaptador temporal para usar las vistas estables con el inventario del piloto.
 * Los límites se comprueban al compilar para evitar dos rutas de escritura.
 */
export function connectInventory(original: string) {
  let html = original.replaceAll('\r\n', '\n')
  function replaceBlock(start: string, end: string, replacement = '') {
    const from = html.indexOf(start)
    const to = html.indexOf(end, from + start.length)
    if (from < 0 || to < 0) throw Error('Revisa la integración de inventario en ' + start)
    html = html.slice(0, from) + replacement + '\n' + html.slice(to)
  }
  replaceBlock(
    'const norm=x=>',
    'const count=',
    'const {norm,total,cardKey,consolidate,groupSettings,energyCount,energyEntries,parseBackup}=FB',
  )
  replaceBlock('const total=rows=>', 'let db,state')
  replaceBlock('function consolidate(', 'const firebaseApp=')
  replaceBlock(
    'let unsubscribe,inventoryRef,',
    'const nav=',
    "let session=0,pending=false,fromCache=true,problem='',sharedValue=null",
  )
  replaceBlock(
    'function receive(',
    'FB.onAuthStateChanged',
    `
const {priceFor,savePrice,rates}=FB.createPrices(
 (key,refresh)=>{if(state?.rows.some(r=>r.key===key))syncValue(refresh)},
 ()=>notify('Precio disponible solo en esta sesión.'))
const store=FB.createSession(db,priceFor,()=>navigator.onLine,notify)
const syncValue=store.syncValue
store.subscribe((snapshot,changed)=>{
 const previous=state
 state=snapshot.inventory
 pending=snapshot.pending
 fromCache=snapshot.fromCache
 problem=snapshot.error?'Sin acceso a Firestore':''
 busy=snapshot.busy
 sharedValue=snapshot.value
 statusPWA()
 if(snapshot.error){
 nav.style.display='none'
 modal.close()
 $('viewer').close()
 app.textContent='No se pudo abrir el inventario. Revisa los datos y los permisos. '+snapshot.error
 return
 }
 if(!state){
 if(fromCache&&auth.currentUser)app.textContent='Esperando conexión para cargar el inventario…'
 return
 }
 if(!changed){showValue();return}
 const groups=state.groups
` +
      original
        .slice(
          original.indexOf(" nav.style.display=''", original.indexOf('function receive(')),
          original.indexOf('FB.onAuthStateChanged'),
        )
        .trimEnd()
        .slice(0, -1) +
      '})',
  )
  replaceBlock(' clearTimeout(valueTimer);', ' current=', ' store.close()')
  replaceBlock(
    ' inventoryRef=FB.collection(',
    "$('logout').onclick=",
    ` store.connect(user.uid)
 })`,
  )
  replaceBlock(
    'const modifiedKey=',
    'const group=id=>',
    `
async function save(next,msg,after,addition=null,replaceAll=false){
 if(busy||!state)return
 const token=session
 try{
 const saved=await store.save(next,addition,replaceAll)
 if(!saved||token!==session)return
 modal.close()
 after()
 notify(addition&&!navigator.onLine?'Guardada localmente. Pendiente de sincronizar.':msg)
 }catch(err){
 if(token!==session)return
 modal.close()
 if(err.message==='offline')return alert('Espera a tener conexión y terminar la sincronización. Puedes seguir registrando cartas en tus grupos.')
 if(err.message==='stale')return alert('Otro dispositivo modificó el inventario. Revisa las cantidades y vuelve a intentarlo.')
 alert('No se guardó el cambio. Comprueba la conexión y los permisos. '+(err.code||err.message))
 }
}
`,
  )
  replaceBlock(
    ' const next=structuredClone(state)\n next.groups=next.groups.filter(g=>g.id!==id)\n next.rows=next.rows.filter(r=>r.group!==id)',
    " save(next,'Grupo eliminado'",
    " const next=FB.removeGroup(state,id,$('target')?.value)",
  )
  replaceBlock(
    '  const next=structuredClone(state),amounts=new Map()',
    '  save(next,count(total(moves))',
    "  const moves=sources.map((r,i)=>({...r,qty:r.group===dest?0:$('units'+i).valueAsNumber})).filter(r=>r.qty)\n  if(!moves.length)return\n  const next=FB.transfer(state,moves,dest)",
  )
  replaceBlock(
    ' const next=structuredClone(state)\n next.rows[state.rows.indexOf(r)].qty=qty',
    ' const filter=',
    ' const next=FB.setQuantity(state,r,qty)',
  )
  replaceBlock(
    " const n=$('amount').valueAsNumber,next=structuredClone(state),item=",
    ' if(!move&&!n&&!confirm',
    " const n=$('amount').valueAsNumber",
  )
  replaceBlock(
    ' item.qty=move?r.qty-n:n',
    ' save(next,move?',
    " const next=move?FB.transfer(state,[{...r,qty:n}],$('target').value):FB.setQuantity(state,r,n)",
  )
  replaceBlock('function groupSettings(', 'function deckStatus(')
  replaceBlock(
    'function merge(data,row)',
    'let viewOptions=',
    'function merge(data,row){data.rows=FB.merge(data.rows,row)}',
  )
  replaceBlock('function energyEntries(g)', 'function energyLabel(')
  replaceBlock(
    'function inventory(){',
    ' app.innerHTML=',
    'function inventory(){\n const cards=FB.inventoryCards(state)',
  )
  replaceBlock('const rates=', 'const mxFormat=')
  replaceBlock('const priceCache=', 'function priceLine(')
  replaceBlock(
    'let sharedValue=null,valueTimer',
    'function showValue(',
    'const valuation=(items,rev)=>FB.valuation(items,rev,priceFor)',
  )
  replaceBlock('function syncValue(', 'function estimate(')
  replaceBlock(
    'const catalogCache=',
    'function enableLookup(',
    'const {cardDetails,catalog}=FB.createCatalog()',
  )
  replaceBlock(
    'function cardKey(',
    ' const url=URL.createObjectURL',
    'function exportJSON(id){\n const data=FB.exportData(state,id,deckReview)',
  )
  replaceBlock('function parseBackup(', 'async function importJSON(')
  if (
    /FB\.(runTransaction|writeBatch|onSnapshot|collection)\(|\binventoryRef\b|\bvalueTimer\b|\brefreshPending\b|\blatest\b|\bcatalogCache\b/.test(
      html,
    )
  )
    throw Error('Quedaron referencias a la persistencia anterior')
  return connectScreens(html)
}
