import type { createPrices } from '../features/pricing/prices'
import { firebaseBackend } from './firebase'
const config = {
  apiKey: 'AIzaSyCNwLu1CGs1DeaT5-BLhMot9lJDKX5yAvA',
  authDomain: 'coucat-c1433.firebaseapp.com',
  databaseURL: '',
  messagingSenderId: '544718895395',
  projectId: 'coucat-c1433',
  storageBucket: 'coucat-c1433.firebasestorage.app',
}
export function openBackend(
  { priceFor: prices }: ReturnType<typeof createPrices>,
  show: (text: string) => void,
) {
  const { store, identity } = firebaseBackend(config, prices, show)
  return { store, identity }
}
