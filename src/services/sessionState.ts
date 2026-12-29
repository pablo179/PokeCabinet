import type { Inventory } from '../features/inventory/model.ts'
import type { Valuation } from '../features/pricing/valuation.ts'
export type SessionState = {
  inventory: Inventory | null
  pending: boolean
  fromCache: boolean
  busy: boolean
  value: Valuation | null
  error: string
}
type Listener = (state: SessionState, changed: boolean) => void
export const empty: SessionState = {
  inventory: null,
  pending: false,
  fromCache: true,
  busy: false,
  value: null,
  error: '',
}

// Suscribir una vista no abre otra escucha de Firestore.
export function createSessionState() {
  let status = empty
  const listeners = new Set<Listener>()
  function publish(next: SessionState, changed = false) {
    status = next
    for (const listener of listeners) listener(status, changed)
  }
  return {
    publish,
    getSnapshot: () => status,
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
export type User = { uid: string; email: string | null }
export type Identity = {
  preview?: boolean
  watch: (accept: (user: User | null) => void) => () => void
  signIn: () => void
  signOut: () => void
}

export type SessionStore = Pick<
  ReturnType<typeof createSessionState>,
  'getSnapshot' | 'subscribe'
> & {
  connect: (uid: string) => void
  close: () => void
}
