import type { Inventory, Row } from '../features/inventory/model'
import { consolidate } from '../features/inventory/model'
import { prepareCommit } from '../features/inventory/documents'
import { valuation, type PriceLookup } from '../features/pricing/valuation'
import type { SessionState } from '../services/inventorySession'

export * from '../pilot/sharedApi'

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
let observer: Observer
export const demo = {
  get currentUser() {
    return load() ? visitor : null
  },
  watch(receive: Observer) {
    observer = receive
    queueMicrotask(() => receive(demo.currentUser))
  },
  start() {
    localStorage.setItem(key, JSON.stringify(sample()))
    observer(visitor)
  },
  end() {
    localStorage.removeItem(key)
    observer(null)
  },
}
window.addEventListener('storage', (event) => {
  if (event.key === key && observer) observer(demo.currentUser)
})

export function createSession(prices: PriceLookup) {
  let inventory: Inventory | null = null
  let render: (snapshot: SessionState, changed: boolean) => void
  function publish(changed: boolean) {
    render(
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
    subscribe(listener: typeof render) {
      render = listener
    },
    connect() {
      inventory = load()
      publish(true)
    },
    close() {
      inventory = null
      publish(false)
    },
    syncValue() {
      if (inventory) publish(false)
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
      publish(true)
      return true
    },
  }
}
