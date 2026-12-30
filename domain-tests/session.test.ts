import { test } from 'node:test'
import assert from 'node:assert/strict'
import { observeAccount } from '../src/services/accountSession.ts'
import {
  createSessionState,
  empty,
  type Identity,
  type User,
} from '../src/services/sessionState.ts'

test('La cuenta y las pantallas comparten la instantánea y pueden desuscribirse por separado', () => {
  const store = createSessionState()
  const original = store.getSnapshot()
  assert.equal(original, store.getSnapshot())
  const events: string[] = []
  const first = store.subscribe(() => {
    events.push('cuenta')
  })
  const second = store.subscribe((snapshot, changed) => {
    assert.equal(snapshot, store.getSnapshot())
    events.push(changed ? 'inventario' : 'metadatos')
  })
  store.publish({ ...original, busy: true })
  assert.notEqual(original, store.getSnapshot())
  assert.equal(original.busy, false)
  first()
  store.publish({ ...original, pending: true }, true)
  second()
  store.publish(empty)
  assert.deepEqual(events, ['cuenta', 'metadatos', 'inventario'])
})

test('Solo hay una conexión activa por usuario y se descartan avisos posteriores al cierre', () => {
  let send!: (user: User | null) => void
  const calls: string[] = []
  const identity: Identity = {
    watch(listener) {
      send = listener
      return () => calls.push('fin')
    },
    signIn() {},
    signOut() {},
  }
  const connected = new Set<string>()
  const store = {
    ...createSessionState(),
    connect(id: string) {
      assert.equal(connected.size, 0)
      connected.add(id)
      calls.push('conectar ' + id)
    },
    close() {
      connected.clear()
    },
  }
  const stop = observeAccount(identity, store, (u) => calls.push(u?.uid ?? 'salir'))
  const a = { uid: 'A', email: null }
  const b = { uid: 'B', email: null }
  send(a)
  send({ ...a })
  const unsubscribe = store.subscribe(() => {})
  unsubscribe()
  send(b)
  send(null)
  send(null)
  send(a)
  stop()
  stop()
  send(b)
  assert.equal(connected.size, 0)
  assert.deepEqual(calls, ['A', 'conectar A', 'B', 'conectar B', 'salir', 'A', 'conectar A', 'fin'])
})
