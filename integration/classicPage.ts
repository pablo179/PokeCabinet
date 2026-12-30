import emulatorConfig from '../firebase/firebase.emulators.json' with { type: 'json' }

// La versión clásica y React deben usar el mismo proyecto, clave de persistencia y emuladores.
export function classicPage(source: string) {
  const { emulators } = emulatorConfig
  const config = {
    projectId: 'demo-pokecabinet',
    apiKey: 'demo-key',
    authDomain: 'demo-pokecabinet.firebaseapp.com',
  }
  const html = source
    .replace(
      /const firebaseApp=FB.initializeApp\(.*\)/,
      'const firebaseApp=FB.initializeApp(' + JSON.stringify(config) + ')',
    )
    .replace(
      'const auth=FB.getAuth(firebaseApp)',
      '$&\nFB.connectAuthEmulator(auth,"http://127.0.0.1:' +
        emulators.auth.port +
        '",{disableWarnings:true})',
    )
    .replace(
      /db=FB.initializeFirestore[^\r\n]*/,
      '$&\nFB.connectFirestoreEmulator(db,"127.0.0.1",' + emulators.firestore.port + ')',
    )
  if (
    !html.includes('FB.connectAuthEmulator(') ||
    !html.includes('FB.connectFirestoreEmulator(') ||
    html.includes('coucat-c1433')
  ) {
    throw Error('Revisa el aislamiento del inicio local en classicPage.ts')
  }
  return html
}
