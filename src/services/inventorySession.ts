import { createInventoryRepository, receive, type Repository } from './inventoryRepository.ts'
import {
  shouldSync,
  valuation,
  type PriceLookup,
  type Valuation,
} from '../features/pricing/valuation.ts'
import type { Inventory, Row } from '../features/inventory/model.ts'
import type { Firestore, QuerySnapshot } from 'firebase/firestore'

export type SessionState = {
  inventory: Inventory | null
  pending: boolean
  fromCache: boolean
  busy: boolean
  value: Valuation | null
  error: string
}
type Listener = (state: SessionState, changed: boolean) => void
const empty: SessionState = {
  inventory: null,
  pending: false,
  fromCache: true,
  busy: false,
  value: null,
  error: '',
}

export function createSession(
  db: Firestore,
  prices: PriceLookup,
  online: () => boolean,
  notify: (message: string) => void,
) {
  let status = empty
  let repository: Repository | undefined
  let latest: QuerySnapshot | undefined
  let prefs: Inventory['prefs'] = {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let refreshPending = false
  const listeners = new Set<Listener>()
  function publish(next: SessionState, changed = false) {
    status = next
    for (const listener of listeners) listener(status, changed)
  }
  function close() {
    clearTimeout(timer)
    refreshPending = false
    repository?.dispose()
    repository = undefined
    latest = undefined
    prefs = {}
    publish(empty)
  }
  function connect(uid: string) {
    close()
    const repo = createInventoryRepository(db, uid, prices)
    repository = repo
    function fail(code: string) {
      if (repo !== repository) return
      close()
      publish({ ...empty, error: code })
    }
    repo.subscribe(
      (snap) => {
        if (repo !== repository) return
        latest = snap
        if (status.busy) {
          publish({
            ...status,
            pending: snap.metadata.hasPendingWrites,
            fromCache: snap.metadata.fromCache,
          })
          return
        }
        try {
          applySnapshot(snap)
        } catch {
          fail('invalid-data')
        }
      },
      (error) => fail(error.code),
    )
    return () => {
      if (repo === repository) close()
    }
  }

  function applySnapshot(snap: QuerySnapshot) {
    const result = receive(snap, status.inventory, prefs)
    const { changed, state: inventory, ...current } = result
    publish({ ...current, inventory, error: '', busy: false }, changed)
    syncValue()
  }

  function canSync() {
    return (
      repository &&
      status.inventory &&
      !status.busy &&
      !status.pending &&
      !status.fromCache &&
      online()
    )
  }

  function syncValue(refresh = false) {
    refreshPending ||= refresh
    if (!canSync()) return
    clearTimeout(timer)
    const repo = repository!
    const current = status.inventory!
    const expected = status.value
    const value = valuation(current.rows, current.rev, prices)
    if (!shouldSync(value, expected, refreshPending)) {
      refreshPending = false
      return
    }
    timer = setTimeout(async () => {
      if (repository !== repo || status.inventory?.rev !== value.rev || !canSync()) return
      refreshPending = false
      try {
        await repo.syncValue(value, expected)
      } catch {
        if (repo === repository)
          notify('No se pudo sincronizar la valoración. Se conservan los precios locales.')
      }
    }, 250)
  }

  async function save(next: Inventory, addition?: Row, replaceAll = false) {
    const repo = repository
    const previous = status.inventory
    if (!repo || !previous || status.busy) return false
    if (addition) {
      const commit = repo.add(previous, addition, status.value)
      prefs = next.prefs
      // El lote se refleja mediante la instantánea local incluso sin conexión.
      publish({ ...status, inventory: { ...previous, prefs } })
      commit.catch((error) => {
        if (repo === repository)
          notify(
            'No se pudo guardar ' +
              addition.code +
              ' ' +
              addition.number +
              '. Revisa el grupo. ' +
              error.code,
          )
      })
      return true
    }
    if (!canSync()) throw Error('offline')
    latest = undefined
    publish({ ...status, busy: true })
    try {
      const commit = await repo.save(previous, next, replaceAll)
      if (repo !== repository) return false
      prefs = next.prefs
      publish({ ...status, busy: false, inventory: commit.state, value: commit.value })
      syncValue()
      return true
    } finally {
      if (repo === repository) {
        if (status.busy) publish({ ...status, busy: false })
        // Una instantánea puede llegar durante la transacción o después de una colisión.
        const delayed = latest as QuerySnapshot | undefined
        if (
          delayed &&
          (status.inventory === previous ||
            Number(delayed.docs.find((doc) => doc.id === 'meta')?.data().rev) >
              status.inventory!.rev)
        )
          applySnapshot(delayed)
      }
    }
  }

  return {
    connect,
    close,
    save,
    syncValue,
    getSnapshot: () => status,
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
