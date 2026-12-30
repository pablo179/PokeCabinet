import { initializeApp, FirebaseError, type FirebaseOptions } from 'firebase/app'
import {
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  getAuth,
} from 'firebase/auth'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import type { Identity } from '../services/sessionState'
import type { PriceLookup } from '../features/pricing/valuation.ts'
import { createSession } from '../services/inventorySession'

export function firebaseBackend(
  config: FirebaseOptions,
  prices: PriceLookup,
  show: (text: string) => void,
) {
  const firebaseApp = initializeApp(config)
  const auth = getAuth(firebaseApp)
  const db = initializeFirestore(firebaseApp, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  const identity: Identity = {
    watch: (listener) => onAuthStateChanged(auth, listener),
    signIn: async () => {
      try {
        const provider = new GoogleAuthProvider()
        provider.setCustomParameters({ prompt: 'select_account' })
        await signInWithPopup(auth, provider)
      } catch (error) {
        const code = error instanceof FirebaseError ? error.code : 'unknown'
        if (code !== 'auth/popup-closed-by-user')
          alert(
            'No se pudo iniciar sesión. Comprueba tu conexión y permite las ventanas emergentes. ' +
              code,
          )
      }
    },
    signOut: () => signOut(auth),
  }

  const store = createSession(db, prices, () => navigator.onLine, show)
  return { identity, store, db, auth }
}
