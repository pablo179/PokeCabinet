import { createInventoryRepository, receive, type Repository } from './inventoryRepository.ts'
import { shouldSync, valuation, type PriceLookup } from '../features/pricing/valuation.ts'
import type { Inventory, Row } from '../features/inventory/model.ts'
import type { Firestore, QuerySnapshot } from 'firebase/firestore'
import { createSessionState, empty } from './sessionState.ts'

export function createSession(
  db: Firestore,
  prices: PriceLookup,
  online: () => boolean,
  notify: (message: string) => void,
) {
  const { getSnapshot, subscribe, publish } = createSessionState()
  let repository: Repository | undefined
  let latest: QuerySnapshot | undefined
  let prefs: Inventory['prefs'] = {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let refreshPending = false
  function close() {
    clearTimeout(timer)
    refreshPending = false
    repository?.dispose()
    repository = undefined
    latest = undefined
    prefs = {}
    publish({ ...empty })
  }
  function connect(uid: string) {
    if (repository) close()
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
        if (getSnapshot().busy) {
          publish({
            ...getSnapshot(),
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
    const result = receive(snap, getSnapshot().inventory, prefs)
    const { changed, state: inventory, ...current } = result
    publish({ ...current, inventory, error: '', busy: false }, changed)
    syncValue()
  }

  function canSync() {
    const { inventory, busy, pending, fromCache } = getSnapshot()
    return repository && inventory && !busy && !pending && !fromCache && online()
  }

  function syncValue(refresh = false) {
    refreshPending ||= refresh
    if (!canSync()) return
    clearTimeout(timer)
    const repo = repository!
    const { inventory: current, value: expected } = getSnapshot()
    if (!current) return
    const value = valuation(current.rows, current.rev, prices)
    if (!shouldSync(value, expected, refreshPending)) {
      refreshPending = false
      return
    }
    timer = setTimeout(async () => {
      if (repository !== repo || getSnapshot().inventory?.rev !== value.rev || !canSync()) return
      refreshPending = false
      try {
        await repo.syncValue(value, expected)
      } catch {
        if (repo === repository)
          notify(
            'No se pudo sincronizar la valoración. Los precios siguen disponibles en esta pestaña.',
          )
      }
    }, 250)
  }

  async function save(next: Inventory, addition?: Row, replaceAll = false) {
    const repo = repository
    const { inventory: previous, busy } = getSnapshot()
    if (!repo || !previous || busy) return false
    if (addition) {
      const commit = repo.add(previous, addition, getSnapshot().value)
      prefs = next.prefs
      // El lote se refleja mediante la instantánea local incluso sin conexión.
      publish({ ...getSnapshot(), inventory: { ...previous, prefs } })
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
    publish({ ...getSnapshot(), busy: true })
    try {
      const commit = await repo.save(previous, next, replaceAll)
      if (repo !== repository) return false
      prefs = next.prefs
      publish({ ...getSnapshot(), busy: false, inventory: commit.state, value: commit.value })
      syncValue()
      return true
    } finally {
      if (repo === repository) {
        if (getSnapshot().busy) publish({ ...getSnapshot(), busy: false })
        // Una instantánea puede llegar durante la transacción o después de una colisión.
        const delayed = latest as QuerySnapshot | undefined
        if (
          delayed &&
          (getSnapshot().inventory === previous ||
            Number(delayed.docs.find((doc) => doc.id === 'meta')?.data().rev) >
              getSnapshot().inventory!.rev)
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
    getSnapshot,
    subscribe,
  }
}
