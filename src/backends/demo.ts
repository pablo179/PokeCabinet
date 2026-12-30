import type { createPrices } from '../features/pricing/prices'
import type { Inventory, Row } from '../features/inventory/model'
import { consolidate } from '../features/inventory/model'
import { prepareCommit } from '../features/inventory/documents'
import { valuation, type PriceLookup } from '../features/pricing/valuation'
import { createSessionState } from '../services/sessionState'

const key = 'pokecabinet.hosting-demo.v1'
const visitor = { uid: 'demo', email: 'Inventario de prueba' }
const box = '1d43a541-040c-4ba2-a50f-5373fbec0271'
const deck = '24e4dd63-7bae-4547-957c-44ea99a1a8ca'
function sample(): Inventory {
  return {
    groups: [
      { id: box, name: 'Carpeta azul', kind: 'collection', energy: {} },
      { id: deck, name: 'Mazo de práctica', kind: 'casual', energy: { Agua: 8 } },
    ],
    rows: consolidate([
      { code: 'MEG', number: '076/132', name: 'Riolu', group: box, qty: 2 },
      { code: 'MEG', number: '077/132', name: 'Lucario', group: box, qty: 1 },
      { code: 'MEG', number: '076/132', name: 'Riolu', group: deck, qty: 1 },
    ]),
    rev: 1,
    prefs: {},
  }
}

// El único origen de datos es el navegador del visitante. El canal no tiene credenciales.
function load() {
  const raw = localStorage.getItem(key)
  return raw ? (JSON.parse(raw) as Inventory) : null
}

type Observer = (user: typeof visitor | null) => void
let observer: Observer | undefined
const demo = {
  preview: true,
  watch(receive: Observer) {
    function signedIn(event: StorageEvent) {
      if (event.key === key && !event.oldValue && event.newValue) receive(visitor)
    }
    window.addEventListener('storage', signedIn)
    observer = receive
    queueMicrotask(() => {
      if (observer === receive) receive(load() ? visitor : null)
    })
    return () => {
      window.removeEventListener('storage', signedIn)
      if (observer === receive) observer = undefined
    }
  },
  signIn() {
    localStorage.setItem(key, JSON.stringify(sample()))
    observer?.(visitor)
  },
  signOut() {
    localStorage.removeItem(key)
    observer?.(null)
  },
}

function createSession(prices: PriceLookup) {
  let inventory: Inventory | null = null
  const { getSnapshot, subscribe, publish } = createSessionState()
  function reload(event: StorageEvent) {
    if (event.key !== key) return
    inventory = load()
    if (!inventory) observer?.(null)
    else update(true)
  }
  function update(changed: boolean) {
    publish(
      {
        inventory,
        value: inventory ? valuation(inventory.rows, inventory.rev, prices) : null,
        pending: false,
        fromCache: false,
        busy: false,
        error: '',
      },
      changed,
    )
  }
  return {
    getSnapshot,
    subscribe,
    connect() {
      window.addEventListener('storage', reload)
      inventory = load()
      update(true)
    },
    close() {
      window.removeEventListener('storage', reload)
      inventory = null
      update(false)
    },
    syncValue() {
      if (inventory) update(false)
    },
    async save(next: Inventory, addition?: Row, replaceAll = false) {
      const previous = load()
      if (!previous || !inventory || previous.rev !== inventory.rev || next.rev !== inventory.rev)
        throw Error('stale')
      const proposed = addition
        ? { ...next, rows: consolidate([...previous.rows, addition]) }
        : next
      const commit = prepareCommit(
        previous,
        proposed,
        { rev: previous.rev, groups: {} },
        replaceAll,
        prices,
        Date.now(),
      )
      localStorage.setItem(key, JSON.stringify(commit.state))
      inventory = commit.state
      update(true)
      return true
    },
  }
}

export function openBackend({ priceFor: prices }: ReturnType<typeof createPrices>) {
  return { identity: demo, store: createSession(prices) }
}
