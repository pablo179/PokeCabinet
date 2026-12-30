import { suggestSets } from '../src/features/inventory/suggestSets.ts'
import { printedNumber, createCardRow } from '../src/features/inventory/cardRegistration.ts'
import { duplicateNotice } from '../src/features/inventory/duplicateNotice.ts'
import { visibleCards, expansions } from '../src/features/inventory/filterCards.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  cardKey,
  consolidate,
  merge,
  inventoryCards,
  total,
  energyCount,
  modifiedKey,
  type Inventory,
} from '../src/features/inventory/model.ts'
import {
  registerCard,
  setQuantity,
  exchangeCards,
  transfer,
  removeGroup,
} from '../src/features/inventory/operations.ts'
import { decodeInventory, planChanges, prepareCommit } from '../src/features/inventory/documents.ts'
import {
  BackupValidationError,
  parseBackupJSON,
  parseBackup,
  type BackupErrorCode,
} from '../src/features/backups/parseBackup.ts'
import { exportData } from '../src/features/backups/exportData.ts'
import {
  shouldSync,
  valuation,
  revisedValue,
  readValue,
  sameValue,
} from '../src/features/pricing/valuation.ts'
import { energyTypes } from '../src/features/energies/energyTypes.ts'

const example = JSON.parse(readFileSync('docs/ejemplo.json', 'utf8'))
const fakeReview = { read: () => null, analyze: () => ({}) }
const noPrice = () => undefined
const groupA = crypto.randomUUID(),
  groupB = crypto.randomUUID()
const print = { code: 'MEG', number: '076/132', name: 'Riolu' }
const stock = [
  { ...print, qty: 2, group: groupA },
  { ...print, number: '76', qty: 1, group: groupA },
  { ...print, qty: 4, group: groupB },
]
function fixture(): Inventory {
  return {
    groups: [
      { id: groupA, name: 'Carpeta', kind: 'collection', energy: {} },
      {
        id: groupB,
        name: 'Baraja',
        kind: 'official',
        format: 'standard',
        energy: { [energyTypes[0].name]: 12 },
      },
    ],
    rows: consolidate(stock),
    rev: 2,
    prefs: {},
  }
}

test('Las sugerencias priorizan el código, aceptan dos idiomas y limitan la lista', () => {
  assert.equal(suggestSets('meg')[0][0], 'MEG')
  assert.equal(suggestSets('mega evolution')[0][0], 'MEG')
  assert.equal(suggestSets('megaevolucion')[0][0], 'MEG')
  assert.equal(suggestSets('').length, 10)
  assert.deepEqual(suggestSets('xyz-no-existe'), [])
})

test('El número impreso conserva el cursor y permite borrar la barra', () => {
  assert.deepEqual(printedNumber('076132', 6, false), { value: '076/132', cursor: 7 })
  assert.deepEqual(printedNumber('0761', 3, false), { value: '076/1', cursor: 3 })
  assert.deepEqual(printedNumber('076132', 3, true), { value: '076132', cursor: 3 })
  assert.deepEqual(printedNumber('TG03', 4, false), { value: 'TG03', cursor: 4 })
  const draft = createCardRow(' meg ', ' 076 / 132 ', ' Riolu ', groupA, 2)
  assert.deepEqual(draft, {
    code: 'MEG',
    number: '076/132',
    key: cardKey('MEG', '76'),
    name: 'Riolu',
    group: groupA,
    qty: 2,
  })
})

test('La vista previa suma las ubicaciones de una impresión sin modificar el borrador ni el inventario', () => {
  const inventory = fixture()
  const before = structuredClone(inventory)
  const key = cardKey('MEG', '76')
  assert.equal(duplicateNotice(inventory, cardKey('MEG', '077'), groupA, 1), null)
  const preview = duplicateNotice(inventory, key, groupB, 2)
  assert.deepEqual(preview, {
    name: print.name,
    locations: [
      { id: groupA, name: 'Carpeta', qty: 3 },
      { id: groupB, name: 'Baraja', qty: 4 },
    ],
    destination: 'Baraja',
    previous: 7,
    increment: 2,
    next: 9,
  })
  assert.equal(duplicateNotice(inventory, key, groupA, 0)?.next, 7)
  assert.deepEqual(inventory, before)
  inventory.rows[0].name = ''
  assert.equal(duplicateNotice(inventory, key, groupA, 1)?.name, inventory.rows[0].number)
})

test('Registrar copias conserva el primer nombre, el total y las preferencias sin mutar el inventario', () => {
  const state = fixture()
  state.rows[0].name = ''
  const before = structuredClone(state)
  const input = { ...state.rows[0], name: 'Otro nombre', qty: 2 }
  const { next, addition, copies } = registerCard(state, input)
  assert.deepEqual(state, before)
  assert.equal(input.name, 'Otro nombre')
  assert.deepEqual(addition, { ...input, name: 'Riolu' })
  assert.deepEqual(
    next.rows.map((row) => [row.name, row.qty]),
    [
      ['Riolu', 5],
      ['Riolu', 4],
    ],
  )
  assert.equal(copies, 9)
  assert.deepEqual(next.prefs, { code: input.code, group: groupA })
  assert.equal(next.rev, state.rev)

  const fresh = registerCard({ ...state, rows: [] }, input)
  assert.deepEqual(fresh.next.rows, [input])
  assert.equal(fresh.copies, 2)
})

test('La identidad, la consolidación y los totales coinciden con la versión estable', () => {
  for (const [number, normalized] of [
    ['076/132', '76'],
    ['76', '76'],
    ['TG001/TG30', 'TG1'],
    ['000', '0'],
    ['XY002a', 'XY2a'],
    ['A01', 'A1'],
  ]) {
    assert.equal(cardKey('MEG', number), JSON.stringify(['MEG', normalized]))
  }
  const state = fixture()
  assert.deepEqual(
    state.rows.map(({ number, qty }) => [number, qty]),
    [
      ['076/132', 3],
      ['076/132', 4],
    ],
  )
  assert.equal(total(state.rows), 7)
  assert.equal(energyCount(state.groups[1]), 12)
  assert.equal(inventoryCards(state).length, 1)
  assert.equal(inventoryCards(state)[0].locations.length, 2)
  assert.equal(inventoryCards(state)[0].qty, 7)
})

test('Trasladar y eliminar un grupo consolidan las copias en destino sin mutar la entrada', () => {
  const state = fixture(),
    row = state.rows[0]
  const next = transfer(state, [{ ...row, qty: 2 }], groupB)
  assert.deepEqual(
    next.rows.map((item) => item.qty),
    [1, 6],
  )
  const removed = removeGroup(next, groupA, groupB)
  assert.equal(removed.groups.length, 1)
  assert.equal(removed.rows[0].qty, 7)
  assert.equal(setQuantity(removed, removed.rows[0], 0).rows.length, 0)
  assert.throws(() => transfer(state, [{ ...row, qty: 4 }], groupB))
  assert.throws(() => transfer(state, [row, row], groupB))
  assert.throws(() => removeGroup(state, groupA, groupA))
  assert.equal(merge(state.rows, row)[0].qty, 6)
  assert.deepEqual(
    state.rows.map((item) => item.qty),
    [3, 4],
  )
})

test('Documentos previos, precios reservados, revisión y marcas de modificación', () => {
  const previous = fixture()
  const before = {
    rev: 2,
    groups: { [groupA]: { name: 'Carpeta' }, [groupB]: { name: 'Baraja' }, _custom: { v: 1 } },
  }
  const decoded = decodeInventory(before, stock, {})
  const orphan = { ...stock[0], group: groupB }
  const onlyA = { rev: 2, groups: { [groupA]: { name: 'Origen' } } }
  assert.deepEqual(decodeInventory(onlyA, [orphan], {}).rows, [])
  assert.equal(decoded.groups[0].kind, 'collection')
  assert.equal(planChanges(decoded, decoded, 123).changed.size, 0)
  assert.equal(planChanges(decoded, decoded, 123).removed.length, 0)
  const next = setQuantity(previous, previous.rows[0], 8)
  const commit = prepareCommit(previous, next, before, false, noPrice, 123)
  assert.equal(commit.state.rev, 3)
  assert.equal(commit.changed.size, 1)
  assert.equal(commit.state.rows[0].modified, 123)
  assert.equal(decodeInventory(commit.meta, commit.state.rows, {}).rows[0].modified, 123)
  assert.deepEqual(Reflect.get(commit.meta.groups, '_custom'), before.groups._custom)
  assert(!modifiedKey(previous.rows[0]).includes('.'))
  assert.throws(
    () => prepareCommit(previous, next, { ...before, rev: 3 }, false, noPrice, 123),
    /stale/,
  )
  for (const qty of [-1, 0, 0.1, Number.MAX_SAFE_INTEGER + 1, '4'])
    assert.throws(() => decodeInventory(before, [{ ...stock[0], qty }], {}))
  assert.throws(() => decodeInventory(before, [{ ...stock[0], group: 'desconocido' }], {}))
})

test('Respaldo v2, formato histórico y energías por grupo', () => {
  const state = fixture()
  const backup = exportData(state, '', fakeReview)
  assert.equal(backup.totalQuantity, 7)
  const restored = parseBackup(JSON.parse(JSON.stringify(backup)))
  assert.deepEqual(
    restored.rows.map((row) => row.qty),
    [3, 4],
  )
  const group = exportData(state, groupB, fakeReview)
  assert.equal(group.totalQuantity, 16)
  assert.equal(energyCount(parseBackup(group).groups[0]), 12)
  assert.equal(total(parseBackup(example).rows), example.totalQuantity)
  assert.equal(total(parseBackup({ ...backup, format: 'Cartadex' }).rows), 7)
  assert.deepEqual(
    parseBackupJSON(JSON.stringify(group)).rows.map((row) => row.qty),
    [4],
  )
})

test('El respaldo distingue errores corregibles sin revelar los datos', () => {
  const backup = exportData(fixture(), '', fakeReview)
  const card = backup.cards[0],
    location = card.locations[0],
    setting = backup.groupSettings[0]
  const secret = 'dato-privado@example.invalid'
  const cases: [BackupErrorCode, unknown][] = [
    ['UNSUPPORTED_FORMAT', null],
    ['UNSUPPORTED_FORMAT', { ...backup, format: secret }],
    ['UNSUPPORTED_FORMAT', { ...backup, scope: 'other' }],
    ['UNSUPPORTED_VERSION', { ...backup, version: 3 }],
    ['INVALID_GROUP', { ...backup, scope: 'group' }],
    ['INVALID_GROUP', { ...backup, groups: [secret, null] }],
    ['INVALID_GROUP', { ...backup, groupSettings: [null, null] }],
    ['INVALID_GROUP', { ...backup, groupSettings: [setting] }],
    [
      'INVALID_GROUP',
      { ...backup, groupSettings: [{ ...setting, kind: 'constructor' }, backup.groupSettings[1]] },
    ],
    [
      'INVALID_GROUP',
      { ...backup, groupSettings: [{ ...setting, format: secret }, backup.groupSettings[1]] },
    ],
    ['DUPLICATE_GROUP', { ...backup, groups: ['A', 'a'] }],
    ['DUPLICATE_SETTINGS', { ...backup, groupSettings: [setting, setting] }],
    ['INVALID_CARD', { ...backup, cards: [null] }],
    ['INVALID_CARD', { ...backup, cards: [{ ...card, number: '1/2/3' }] }],
    ['DUPLICATE_CARD', { ...backup, cards: [card, { ...card, number: '76' }] }],
    ['INVALID_LOCATION', { ...backup, cards: [{ ...card, locations: [] }] }],
    ['INVALID_LOCATION', { ...backup, cards: [{ ...card, locations: [null] }] }],
    [
      'INVALID_LOCATION',
      { ...backup, cards: [{ ...card, locations: [{ ...location, group: secret }] }] },
    ],
    [
      'INVALID_LOCATION',
      { ...backup, cards: [{ ...card, locations: [{ ...location, number: '077' }] }] },
    ],
    ['DUPLICATE_LOCATION', { ...backup, cards: [{ ...card, locations: [location, location] }] }],
    [
      'INVALID_QUANTITY',
      { ...backup, cards: [{ ...card, locations: [{ ...location, quantity: 0 }] }] },
    ],
    ['CARD_QUANTITY_MISMATCH', { ...backup, cards: [{ ...card, quantity: 8 }] }],
    ['INVALID_ENERGY', { ...backup, basicEnergies: [null] }],
    [
      'INVALID_ENERGY',
      { ...backup, basicEnergies: [{ ...backup.basicEnergies[0], type: secret }] },
    ],
    [
      'INVALID_QUANTITY',
      { ...backup, basicEnergies: [{ ...backup.basicEnergies[0], quantity: 1000000 }] },
    ],
    [
      'DUPLICATE_ENERGY',
      { ...backup, basicEnergies: [...backup.basicEnergies, ...backup.basicEnergies] },
    ],
    ['INVALID_QUANTITY', { ...backup, totalQuantity: '7' }],
    ['INVALID_QUANTITY', { ...backup, cards: [{ ...card, quantity: 0.25 }] }],
    ['TOTAL_MISMATCH', { ...backup, totalQuantity: 8 }],
  ]
  for (const [code, input] of cases) {
    assert.throws(
      () => parseBackup(input),
      (error) =>
        error instanceof BackupValidationError && error.code === code && error.message === code,
      code,
    )
  }
  assert.throws(() => parseBackupJSON('{"' + secret + '":'), {
    name: 'BackupValidationError',
    code: 'INVALID_JSON',
    message: 'INVALID_JSON',
  })
})

test('Una caché incompleta conserva el total, los traslados mantienen cobertura y las revisiones detectan conflictos', () => {
  const state = fixture()
  const prices = () => ({ cents: 150 })
  const shared = valuation(state.rows, state.rev, prices)
  assert.equal(shared.cents, 1050)
  const next = setQuantity(state, state.rows[0], 4)
  assert.equal(revisedValue(shared, state, next, noPrice).cents, 1200)
  const moved = removeGroup(state, groupA, groupB)
  assert.deepEqual(revisedValue(shared, state, moved, noPrice), { ...shared, rev: 3 })
  assert(!sameValue(shared, { ...shared, cents: 99 }))
  assert(!shouldSync({ ...shared, priced: 2, cents: 250 }, shared, true))
  assert(shouldSync({ ...shared, cents: 840 }, shared, true))
  assert.equal(readValue({ groups: { _valuation: { ...shared, priced: 9 } } }), null)
  const second = { ...state.rows[0], key: cardKey('MEG', '077'), number: '077', qty: 1 }
  const many = { ...state, rows: [...state.rows, second] }
  const complete = valuation(many.rows, many.rev, prices)
  const partial = (key: string) => (key === second.key ? undefined : prices())
  assert.deepEqual(revisedValue(complete, many, setQuantity(many, second, 2), partial), complete)
  assert.equal(
    prepareCommit(many, next, { rev: 2, groups: { _valuation: complete } }, true, noPrice, 100)
      .value.priced,
    0,
  )
})

test('La búsqueda por ubicación respeta el orden y conserva la fila de origen', () => {
  const inventory = fixture()
  const cards = inventoryCards(inventory)
  const location = inventory.groups[1].name
  const result = visibleCards(cards, { query: location.toLowerCase() })
  assert.equal(result.length, 1)
  assert.equal(result[0].r.qty, 7)
  const records = [
    { ...cards[0], code: 'MEG', modified: 20 },
    { ...cards[0], code: 'MEG2', modified: 50 },
    { ...cards[0], code: 'MEG10', modified: 0 },
  ]
  assert.deepEqual(expansions(records), ['MEG', 'MEG2', 'MEG10'])
  assert.deepEqual(
    visibleCards(records, { order: '-modified' }).map((x) => x.i),
    [1, 0, 2],
  )
  assert.deepEqual(
    visibleCards(records, { order: 'modified' }).map((x) => x.i),
    [0, 1, 2],
  )
  assert.equal(visibleCards(records, { code: 'MEG2' })[0].i, 1)
  assert.deepEqual(visibleCards(records, { code: 'NO-EXISTE' }), [])
})

test('El intercambio consolida copias, conserva el tamaño del mazo y rechaza traslados parciales', () => {
  const state = fixture()
  const other = { ...print, number: '077', name: 'Lucario' }
  state.rows = consolidate([
    ...stock,
    { ...other, group: groupB, qty: 2 },
    { ...other, group: groupA, qty: 1 },
  ])
  const outgoing = state.rows.find((r) => r.group === groupB && r.name === 'Lucario')!
  const incoming = state.rows.find((r) => r.group === groupA && r.name === 'Riolu')!
  const before = structuredClone(state)
  const next = exchangeCards(state, outgoing, incoming, 2)
  const count = (id: string) => total(next.rows.filter((r) => r.group === id))
  assert.equal(count(groupA), 4)
  assert.equal(count(groupB), 6)
  assert.deepEqual(
    next.rows.map((r) => [r.group, r.name, r.qty]),
    [
      [groupA, 'Riolu', 1],
      [groupB, 'Riolu', 6],
      [groupA, 'Lucario', 3],
    ],
  )
  assert.equal(next.groups, state.groups)
  assert.equal(next.rev, state.rev)
  for (const qty of [0, 1.5, 3]) assert.throws(() => exchangeCards(state, outgoing, incoming, qty))
  assert.throws(() => exchangeCards(state, incoming, outgoing, 3))
  assert.throws(() => exchangeCards(state, incoming, state.rows[1], 1))
  assert.throws(() => exchangeCards(state, outgoing, outgoing, 1))
  assert.deepEqual(state, before)
})
