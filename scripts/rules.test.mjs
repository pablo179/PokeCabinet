import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import { runnerImport } from 'vite'
import { runInNewContext } from 'node:vm'
import { specialFlags } from '../src/features/decks/specialFlags.ts'
import { analyze } from '../src/features/decks/analyze.ts'
import { cardKey, norm } from '../src/features/inventory/model.ts'

const deck = readFileSync('public/deck-review.js', 'utf8')
const html = readFileSync('src/application.html', 'utf8')

// Inspeccionar literales sin ejecutar el código de la aplicación.
function literal(source, name) {
  const file = ts.createSourceFile(name + '.js', source, ts.ScriptTarget.Latest)
  const found = []
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(file) === name)
      found.push(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(found.length, 1, name)
  return found[0]
}
function fields(node) {
  assert(ts.isObjectLiteralExpression(node))
  const keys = new Map()
  for (const prop of node.properties) {
    assert(ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name))
    assert(!keys.has(prop.name.text), 'Clave duplicada: ' + prop.name.text)
    keys.set(prop.name.text, prop.initializer)
  }
  return keys
}
function list(node, pattern) {
  assert(ts.isArrayLiteralExpression(node) && node.elements.length)
  const values = node.elements.map((item) => {
    assert(ts.isStringLiteral(item) && pattern.test(item.text), 'Valor inválido en la lista')
    return item.text
  })
  assert.equal(new Set(values).size, values.length, 'Valores repetidos')
  return values
}
test('Formato de prohibiciones', () => {
  const formats = fields(literal(html.split('<script>').at(-1), 'bans'))
  assert.deepEqual([...formats.keys()].sort(), ['expanded', 'standard'])
  for (const rules of formats.values())
    for (const [code, numbers] of fields(rules)) {
      assert.match(code, /^[A-Z][A-Z0-9-]*$/)
      list(numbers, /^[A-Z]*[1-9]\d*[A-Z]?$/)
    }
})
test('Rotación y fecha de revisión', () => {
  const marks = list(literal(deck, 'marks'), /^[A-Z]$/)
  // eligibility sigue en el servicio y el informe comprueba la rotación tras la búsqueda.
  const analysis = readFileSync('src/features/decks/analyze.ts', 'utf8')
  const ranges = [deck, analysis].map((source) => {
    const match = source.match(/\[A-([A-Z])\]/)
    assert(match, 'Falta el rango de rotación')
    return match[1]
  })
  assert(
    ranges.every((end) => end.charCodeAt(0) + 1 === marks[0].charCodeAt(0)),
    'Revisa los rangos fuera de rotación',
  )
  for (let i = 1; i < marks.length; i++)
    assert.equal(marks[i].charCodeAt(0), marks[i - 1].charCodeAt(0) + 1)
  const date = literal(deck, 'rulesDate')
  assert(ts.isStringLiteral(date))
  assert.equal(new Date(date.text).toISOString().slice(0, 10), date.text)
})

test('La entrada de producción incorpora el motor completo sin reconstruirlo por fragmentos', async () => {
  const {
    module: { applicationBuild },
  } = await runnerImport('./src/build/productionBuild.ts')
  const plugin = applicationBuild()
  const watched = new Set()
  plugin.buildStart.call({ addWatchFile: (file) => watched.add(file) })
  assert(watched.has('public/deck-review.js'))
  const code = plugin.load('/src/pilot/application.js')
  assert(
    code.includes(deck),
    'La compilación debe usar el mismo motor que el servidor de desarrollo',
  )
})

// Se usan los textos y las prohibiciones locales de la aplicación.
// El contexto no tiene fetch ni acceso al almacenamiento del navegador.
function engine(entries, services = {}) {
  const rules = html.slice(
    html.indexOf('const deckFormats='),
    html.indexOf('\n}', html.indexOf('function bannedPrint(')) + 2,
  )
  const cards = new Map(entries.map(([key, meta]) => [key, meta]))
  const localStorage = {
    getItem(key) {
      return JSON.stringify(cards.get(key.split('.').at(-1)) ?? null)
    },
  }
  return runInNewContext(
    [html.match(/const count=n=>[^\r\n]+/)[0], rules, deck, 'deckReview'].join('\n'),
    {
      FB: { analyze, specialFlags },
      localStorage,
      norm,
      cardKey,
      ...services,
    },
  )
}

function review(entries, group = { kind: 'casual' }) {
  const api = engine(entries)
  const rows = entries.map(([key, , qty = 1, code = 'SET', number = key]) => ({
    key,
    qty,
    code,
    number,
  }))
  const result = api.analyze({ name: 'Prueba', energy: {}, ...group }, rows)
  // Los objetos del contexto de la PWA tienen prototipos de otro ámbito.
  return globalThis.structuredClone(result)
}

const basic = {
  id: 'test-1',
  name: 'Riolu',
  language: 'en',
  category: 'Pokemon',
  stage: 'Basic',
  checkedAt: '2026-01-01T00:00:00.000Z',
}
const standard = { kind: 'official', format: 'standard' }
const expanded = { kind: 'official', format: 'expanded' }

test('Composición: orden, tipos conocidos, otros y fichas incompletas', () => {
  const cards = [
    ...['Basic', 'Stage1', 'Stage2', 'BREAK'].map((stage) => ({ ...basic, stage })),
    ...['Item', 'Supporter', 'Tool', 'Stadium', undefined].map((trainerType) => ({
      ...basic,
      category: 'Trainer',
      trainerType,
    })),
    ...['Basic', 'Special'].map((energyType) => ({ ...basic, category: 'Energy', energyType })),
    { ...basic, stage: undefined },
    null,
    { ...basic, category: 'Other' },
    { ...basic, category: 'Energy' },
  ]
  const report = review(cards.map((card, index) => [String(index), card, index + 1]))
  assert.deepEqual(Object.entries(report.composition), [
    ['Pokémon básicos', 1],
    ['Pokémon Fase 1', 2],
    ['Pokémon Fase 2', 3],
    ['Otros Pokémon', 4],
    ['Objetos', 5],
    ['Partidarios', 6],
    ['Herramientas', 7],
    ['Estadios', 8],
    ['Otros Entrenadores', 9],
    ['Energías básicas', 10],
    ['Energías especiales', 11],
    ['Sin clasificar', 54],
  ])
  assert.equal(report.total, 120)
  assert.deepEqual(report.checks.at(-1), {
    rule: 'Datos incompletos',
    status: 'warning',
    message: 'Riolu SET 11, SET 12, Riolu SET 13, Riolu SET 14',
  })
})

test('Informe informal completo, energías del grupo y copias entre impresiones', () => {
  const report = review(
    [
      ['1', basic, 2],
      ['2', { ...basic, id: 'test-2', name: 'RIOLU', checkedAt: '2025-11-01T00:00:00.000Z' }, 3],
    ],
    { kind: 'casual', energy: { Planta: 54 } },
  )
  assert.equal(report.total, 59)
  assert.equal(report.composition['Energías básicas'], 54)
  assert.equal(report.oldestLookup, '2025-11-01T00:00:00.000Z')
  assert.equal(report.errors, 2)
  assert.equal(report.warnings, 0)
  assert.deepEqual(report.checks, [
    { rule: 'Tamaño', status: 'error', message: '59/60 · Falta 1 carta' },
    { rule: 'Copias por nombre', status: 'error', message: 'Riolu 5 · Máximo general de 4' },
    { rule: 'Pokémon básico', status: 'ok', message: '5 en el mazo' },
    { rule: 'ACE SPEC', status: 'ok', message: '0/1' },
    { rule: 'Pokémon Radiante', status: 'ok', message: '0/1' },
    { rule: 'Estrella Prisma', status: 'ok', message: 'Máximo de 1 por nombre' },
  ])
})

test('Estándar: separar rotación comprobada, falta de datos, candidatos y equivalencia por confirmar', () => {
  const old = { ...basic, regulationMark: 'G', legal: { standard: false } }
  const print = (info) => ({ ...old, reprints: { standard: info } })
  const result = review(
    [
      ['1', print({ complete: true })],
      ['2', old],
      ['3', print({ complete: true, candidates: ['a', 'b'] })],
      ['4', print({ complete: true, equivalent: 'c' })],
      ['5', { ...old, legal: { standard: true } }],
      ['6', basic],
    ],
    standard,
  )
  assert.deepEqual(result.checks.slice(7), [
    {
      rule: 'Estándar',
      status: 'error',
      message: 'Riolu SET 1 · Marca G fuera de rotación. Sin reimpresión vigente localizada.',
    },
    {
      rule: 'Estándar',
      status: 'warning',
      message:
        'Riolu SET 2 · TCGdex indica que esta impresión no es legal. Revisa reimpresiones y excepciones.',
    },
    {
      rule: 'Estándar',
      status: 'warning',
      message: 'Riolu SET 3 · Posible reimpresión: a, b. Compara el texto y las erratas.',
    },
    {
      rule: 'Estándar',
      status: 'warning',
      message: 'Riolu SET 5 · Datos de regulación contradictorios',
    },
    { rule: 'Estándar', status: 'warning', message: 'Riolu SET 6 · Legalidad sin confirmar' },
    {
      rule: 'Reimpresión',
      status: 'warning',
      message: 'Riolu SET 4 → c · Mismo nombre y efecto en inglés. Confirma la equivalencia.',
    },
  ])
})

test('Expandido: la prohibición prevalece sobre legalidad y reimpresiones; informal la omite', () => {
  const rows = [
    ['1', { ...basic, legal: { expanded: true } }, 1, 'NVI', '067/101'],
    [
      '2',
      {
        ...basic,
        id: 'base1-2',
        legal: { expanded: false },
        reprints: { expanded: { complete: true } },
      },
    ],
  ]
  assert.deepEqual(review(rows, expanded).checks.slice(6), [
    {
      rule: 'Prohibiciones',
      status: 'error',
      message: 'Prohibida en Expandido: Riolu NVI 067/101',
    },
    {
      rule: 'Expandido',
      status: 'error',
      message: 'Riolu SET 2 · Anterior a Blanco y Negro. Sin reimpresión localizada.',
    },
  ])
  assert.equal(review(rows).checks.length, 6)
})

test('Límites especiales ya identificados y avisos cuando falta la fase', () => {
  const flagged = { ...basic, flags: ['ACE SPEC', 'Radiant', 'Prism Star'] }
  const result = review([
    ['1', flagged],
    ['2', { ...flagged, id: 'test-2' }],
  ])
  assert.deepEqual(result.checks.slice(3), [
    { rule: 'ACE SPEC', status: 'error', message: '2/1 · SET 1 1, SET 2 1' },
    { rule: 'Pokémon Radiante', status: 'error', message: '2/1 · SET 1 1, SET 2 1' },
    { rule: 'Estrella Prisma', status: 'error', message: 'Riolu 2 · Máximo de 1 por nombre' },
  ])
  const partial = review([['1', { ...basic, stage: undefined }]])
  assert.deepEqual(partial.checks[2], {
    rule: 'Pokémon básico',
    status: 'warning',
    message: 'Faltan datos para comprobar el mínimo',
  })
  assert.equal(partial.checks[3].message, '0/1 · Revisión parcial')
})

function mountedEngine(catalog) {
  const reports = []
  const container = { isConnected: true }
  const api = engine([], {
    $: (id) => {
      assert.equal(id, 'deckReview')
      return container
    },
    FB: {
      analyze,
      specialFlags,
      views: {
        deck: (target, props) => {
          assert.equal(target, container)
          reports.push(props)
        },
      },
    },
    navigator: { onLine: true },
    AbortController: globalThis.AbortController,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    catalog,
  })
  return { api, reports }
}

test('La vista, la actualización y el informe exportable usan la misma ficha en memoria', async () => {
  const key = cardKey('SET', '1')
  const item = { key, code: 'SET', number: '1', qty: 1, name: basic.name }
  const group = { kind: 'casual', name: 'Local', energy: {} }
  const requests = []
  const card = { ...basic, set: { id: 'test' }, localId: '1' }
  const { api, reports } = mountedEngine(async (path) => {
    requests.push(path)
    return { ...card, stage: 'Stage1' }
  })
  // El almacenamiento simulado siempre devuelve null. Solo la caché en memoria puede reflejar estos cambios.
  api.capture(key, card, 'en')
  await api.mount(group, [item])
  assert.equal(reports[0].report.checks[2].message, '1 en el mazo')
  assert.deepEqual(requests, [])
  assert.equal(reports[0].busy, false)
  assert.equal(reports[0].progress, 'Datos locales disponibles.')
  const refresh = reports[0].onRefresh()
  assert.equal(reports.at(-1).busy, true)
  assert.equal(reports.at(-1).progress, 'Consultando fichas: 0/1')
  await reports.at(-1).onRefresh()
  await refresh
  assert.deepEqual(requests, ['en/cards/' + card.id])
  assert.equal(api.read(key).stage, 'Stage1')
  assert.equal(reports.at(-1).busy, false)
  assert.equal(reports.at(-1).progress, 'Se actualizaron 1 fichas.')
  assert.equal(reports.at(-1).report.checks[2].message, 'Falta al menos un Pokémon básico')
  assert.deepEqual(api.analyze(group, [item]), reports.at(-1).report)
})

test('La revisión automática cuenta una sola vez la ficha en espera y conserva la última lectura', async () => {
  const group = { kind: 'casual', name: 'Local', energy: {} }
  const rows = ['1', '2'].map((number) => ({
    key: cardKey('SET', number),
    code: 'SET',
    number,
    qty: 1,
    name: basic.name,
  }))
  const paths = []
  const { api, reports } = mountedEngine(async (path) => {
    paths.push(path)
    throw Error('Fallo local de prueba')
  })
  const card = { ...basic, set: { id: 'test' }, localId: '1' }
  api.capture(rows[0].key, card, 'en')
  // Solo falla la ficha que aún no tiene información en inglés.
  api.capture(rows[1].key, { ...card, id: 'test-2', localId: '2' }, 'es-mx')
  await api.mount(group, rows)
  assert.equal(paths.length, 1)
  assert.match(reports.at(-1).progress, /^Sin actualizar: 1 de 1/)
  rows.push({ ...rows[1], key: cardKey('SET', '3'), number: '3' })
  api.capture(rows[2].key, { ...card, id: 'test-3', localId: '3' }, 'es-mx')
  await api.mount(group, rows)
  assert.equal(paths.length, 2)
  assert.match(reports.at(-1).progress, /^Sin actualizar: 2 de 2/)
  assert.equal(reports.at(-1).busy, false)
  assert.equal(api.read(rows[1].key).id, 'test-2')
})

test('La captura clasifica las marcas especiales por rareza, impresión y nombre en orden estable', () => {
  const api = engine([])
  const cases = [
    [{}, []],
    [{ rarity: 'Ace Spec Rare' }, ['ACE SPEC']],
    [{ set: { id: 'bw7' }, localId: '0137' }, ['ACE SPEC']],
    [{ set: { id: 'bw7' }, localId: '136' }, []],
    [{ rarity: 'Radiant Rare' }, ['Radiant']],
    [{ name: 'Radiant Test', id: 'swsh1-1', rarity: 'Rare' }, ['Radiant']],
    [{ name: 'Radiant Test', id: 'swsh1-1', rarity: 'Rare', category: 'Trainer' }, []],
    [{ name: 'Radiant Test', id: 'test-1', rarity: 'Rare' }, []],
    [{ name: 'Prueba ◇' }, ['Prism Star']],
    [{ name: 'Prueba ♢' }, ['Prism Star']],
    [{ rarity: 'Prism Star' }, ['Prism Star']],
    [
      { set: { id: 'bw7' }, localId: '137', name: 'Prueba ◇', rarity: 'Radiant Rare' },
      ['ACE SPEC', 'Radiant', 'Prism Star'],
    ],
  ]
  for (const [i, [fields, expected]] of cases.entries()) {
    const key = String(i)
    api.capture(key, { ...basic, set: { id: 'test' }, localId: key, ...fields }, 'en')
    assert.deepEqual(Array.from(api.read(key).flags), expected, 'Caso ' + i)
  }
})
