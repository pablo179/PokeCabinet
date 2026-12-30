import type { createPrices } from '../features/pricing/prices'
import emulatorConfig from '../../firebase/firebase.emulators.json'

import { connectAuthEmulator } from 'firebase/auth'
import { connectFirestoreEmulator } from 'firebase/firestore'
import { firebaseBackend } from './firebase'
const config = {
  projectId: 'demo-pokecabinet',
  apiKey: 'demo-key',
  authDomain: 'demo-pokecabinet.firebaseapp.com',
}
export function openBackend(
  { priceFor, savePrice }: ReturnType<typeof createPrices>,
  show: (text: string) => void,
) {
  const { emulators } = emulatorConfig
  const { auth, db, store, identity } = firebaseBackend(config, priceFor, show)
  connectAuthEmulator(auth, 'http://127.0.0.1:' + emulators.auth.port, { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', emulators.firestore.port)
  // Solo los recorridos con emuladores necesitan consultar la sesión y los precios.
  Object.assign(globalThis, { store, savePrice, priceFor, auth })
  return { identity, store }
}
