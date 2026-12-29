import type { Identity, SessionStore, User } from './sessionState.ts'

// La autenticación es la única que cambia de repositorio. Leer o volver a
// montar una vista nunca crea otra conexión.
export function observeAccount(
  identity: Identity,
  store: SessionStore,
  change: (user: User | null) => void,
) {
  let current: User | null | undefined
  let active = true
  const unsubscribe = identity.watch((user) => {
    if (!active || (current !== undefined && current?.uid === user?.uid)) return
    current = user
    store.close()
    change(user)
    if (user) store.connect(user.uid)
  })
  return () => {
    if (!active) return
    active = false
    unsubscribe()
    store.close()
  }
}
