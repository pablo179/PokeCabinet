import {
  collection,
  doc,
  increment,
  onSnapshot,
  runTransaction,
  writeBatch,
  type Firestore,
  type FirestoreError,
  type QuerySnapshot,
  type DocumentData,
} from 'firebase/firestore'
import { modifiedKey, rowId, type Inventory, type Row } from '../features/inventory/model.ts'
import {
  decodeInventory,
  fields,
  prepareCommit,
  revision,
} from '../features/inventory/documents.ts'
import {
  readValue,
  sameValue,
  unitForChange,
  type PriceLookup,
  type Valuation,
} from '../features/pricing/valuation.ts'

export function createInventoryRepository(db: Firestore, uid: string, prices: PriceLookup) {
  const inventory = collection(db, 'users', uid, 'inventory')
  const meta = doc(inventory, 'meta')
  let observing = false
  let stop: (() => void) | undefined
  let disposed = false
  function ensureActive() {
    if (disposed) throw Error('Sesión cerrada')
  }

  function subscribe(
    receive: (snap: QuerySnapshot) => void,
    onError: (error: FirestoreError) => void,
  ) {
    ensureActive()
    if (observing) throw Error('Ya existe una suscripción para esta sesión')
    observing = true
    stop = onSnapshot(
      inventory,
      { includeMetadataChanges: true },
      (snap) => {
        if (!disposed) receive(snap)
      },
      (error) => {
        if (!disposed) onError(error)
      },
    )
  }

  function dispose() {
    disposed = true
    stop?.()
    stop = undefined
  }

  // Una sola escritura en lote, incluso cuando Firestore deja la operación en cola local.
  function add(previous: Inventory, addition: Row, shared: Valuation | null) {
    ensureActive()
    if (
      !previous.groups.some((group) => group.id === addition.group) ||
      !Number.isSafeInteger(addition.qty) ||
      addition.qty <= 0
    )
      throw Error('Alta inválida')
    const batch = writeBatch(db)
    const patch: DocumentData = { rev: increment(1) }
    const unit = unitForChange(shared, previous, addition.key, prices)
    const known = previous.rows.some((row) => row.key === addition.key)
    if (shared?.rev === previous.rev && (unit || !known)) {
      patch['groups._valuation.rev'] = increment(1)
      patch['groups._valuation.total'] = increment(addition.qty)
      if (unit) {
        patch['groups._valuation.cents'] = increment(unit * addition.qty)
        patch['groups._valuation.priced'] = increment(addition.qty)
      }
    }
    patch['groups._modified.' + addition.group + '.' + modifiedKey(addition)] = Date.now()
    batch.update(meta, patch)
    const data: Partial<Row> = fields(addition)
    if (
      !data.name &&
      previous.rows.some((row) => row.key === addition.key && row.group === addition.group)
    )
      delete data.name
    batch.set(
      doc(inventory, rowId(addition)),
      { ...data, qty: increment(addition.qty) },
      { merge: true },
    )
    return batch.commit()
  }

  async function save(previous: Inventory, next: Inventory, replaceAll: boolean) {
    ensureActive()
    const now = Date.now()
    return runTransaction(
      db,
      async (transaction) => {
        const snapshot = await transaction.get(meta)
        ensureActive()
        const commit = prepareCommit(previous, next, snapshot.data(), replaceAll, prices, now)
        transaction.set(meta, commit.meta)
        for (const id of commit.removed) transaction.delete(doc(inventory, id))
        for (const [id, data] of commit.changed) transaction.set(doc(inventory, id), data)
        return { state: commit.state, value: commit.value }
      },
      { maxAttempts: 2 },
    )
  }

  async function syncValue(value: Valuation, expected: Valuation | null) {
    ensureActive()
    await runTransaction(db, async (tx) => {
      const remote = (await tx.get(meta)).data()
      if (disposed || remote?.rev !== value.rev || !sameValue(readValue(remote), expected)) return
      tx.update(meta, { 'groups._valuation': value })
    })
  }

  return { subscribe, dispose, add, save, syncValue }
}

export type Repository = ReturnType<typeof createInventoryRepository>

export function receive(
  snapshot: QuerySnapshot,
  previous: Inventory | null,
  prefs: Inventory['prefs'],
) {
  const { fromCache, hasPendingWrites: pending } = snapshot.metadata
  const meta = snapshot.docs.find((doc) => doc.id === 'meta')?.data()
  const rev = revision(meta)
  const value = readValue(meta)
  const changed =
    !previous ||
    previous.rev !== rev ||
    snapshot.docChanges().some((change) => change.doc.id !== 'meta')
  const waiting = !meta && fromCache && !previous
  const records = () => snapshot.docs.filter((doc) => doc.id !== 'meta').map((doc) => doc.data())
  const state = waiting ? null : changed ? decodeInventory(meta, records(), prefs) : previous
  return { fromCache, pending, state, value, changed }
}
