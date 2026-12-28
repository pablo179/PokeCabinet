// Se compila exclusivamente en modo hosting-preview. El adaptador elimina
// el arranque de Firebase antes de que Vite resuelva las importaciones.
export function previewPage(source: string) {
  let html = source
  function replace(start: string, end: string, code: string) {
    const from = html.indexOf(start)
    const to = html.indexOf(end, from + start.length)
    if (from < 0 || to < 0) throw Error('Revisa la separación de la vista previa: ' + start)
    html = html.slice(0, from) + code + '\n' + html.slice(to)
  }
  replace('const firebaseApp=FB.initializeApp(', 'let session=0,', 'const auth=FB.demo')
  replace(
    'function loginScreen(){',
    'const {priceFor,savePrice,rates}=',
    'function loginScreen(){FB.views.login(FB.demo.start,true)}',
  )
  html = html
    .replace('FB.onAuthStateChanged(auth,user=>{', 'FB.demo.watch(user=>{')
    .replace('FB.signOut(auth)', 'FB.demo.end()')
    .replace(
      'FB.createSession(db,priceFor,()=>navigator.onLine,notify)',
      'FB.createSession(priceFor)',
    )
    .replace('FB.views.sync({signedIn:', 'FB.views.sync({preview:true,signedIn:')
    .replace(
      '<title>',
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self'; connect-src 'self' https://api.tcgdex.net https://assets.tcgdex.net; img-src 'self' data: blob: https://assets.tcgdex.net; style-src 'self' 'unsafe-inline'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'\"><meta name=\"robots\" content=\"noindex,nofollow\"><meta name=\"preview-data\" content=\"browser-only\"><title>Vista previa · ",
    )
  if (
    /FB\.(?:getAuth|initializeApp|initializeFirestore|signInWithPopup|onAuthStateChanged|signOut)|FB\.createSession\(db,|firebaseapp\.com|AIzaSy/.test(
      html,
    ) ||
    !html.includes('FB.demo.watch(') ||
    !html.includes('FB.demo.end()')
  )
    throw Error('La vista previa no está aislada')
  return html
}
