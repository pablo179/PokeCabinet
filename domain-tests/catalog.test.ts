import test from 'node:test'
import assert from 'node:assert/strict'
import { createJsonClient } from '../src/services/api/http.ts'
import { createTCGdex } from '../src/services/api/tcgdex.ts'
import { createCatalog, type CardProvider } from '../src/services/catalog.ts'
import { lookupPrinting } from '../src/services/cardLookup.ts'

const row = { code: 'MEG', number: '076/132' }
const set = { id: 'test', name: 'Prueba', cardCount: { official: 132 } }
const card = {
  id: 'test-076',
  name: 'Riolu',
  localId: '076',
  category: 'Pokemon',
  set,
  image: 'https://assets.tcgdex.net/test/076',
  pricing: { value: 1 },
}

function fixture(...responses: Response[]) {
  const calls: { url: URL; options?: RequestInit }[] = []
  const provider = createTCGdex(async (url, options) => {
    calls.push({ url: new URL(String(url)), options })
    const response = responses.shift()
    if (!response) throw Error('Consulta adicional: ' + String(url))
    return response
  })
  return { provider, catalog: createCatalog(provider), calls }
}
const missing = () => new Response(null, { status: 404 })
const signal = () => new AbortController().signal

test('El cliente JSON respeta la base, codifica parámetros y diferencia ausencia de fallo HTTP', async () => {
  const get = createJsonClient('https://example.invalid/v1/', async (url, options) => {
    const target = new URL(String(url))
    assert.equal(target.searchParams.get('name'), 'A & B + C')
    assert.equal(options?.credentials, 'omit')
    assert.equal(options?.cache, 'no-store')
    return new Response(null, { status: target.pathname.endsWith('/absent') ? 404 : 429 })
  })
  const options = { signal: signal(), query: { name: 'A & B + C' } }
  assert.equal(await get('absent', options), null)
  await assert.rejects(get('cards', options), /HTTP 429/)
  await assert.rejects(get('https://other.invalid/', options), /Ruta de API/)
})

test('Alta, visor y actualización comparten la expansión y la impresión normalizada', async () => {
  const { catalog, calls } = fixture(
    Response.json([]),
    Response.json([{ id: 'other', cardCount: { official: 40 } }, set]),
    missing(),
    Response.json(card),
    Response.json({ ...card, pricing: { value: 2 } }),
  )
  const match = await lookupPrinting(catalog, row.code, row.number, signal())
  if ('message' in match) assert.fail(match.message)
  assert.equal(match.image, card.image + '/low.webp')
  assert.equal(match.card.language, 'en')
  assert.equal(match.printed, 'MEG 076/132')
  const view = await catalog.findPrinting({ ...row, number: '76/132' }, signal())
  assert.equal(view.card, match.card)
  assert.equal(view.card?.fullImage, card.image + '/high.webp')
  assert.equal(calls.length, 4)
  assert.deepEqual(
    calls.map((c) => c.url.pathname),
    ['/v2/es-mx/sets', '/v2/en/sets', '/v2/es-mx/sets/test/076', '/v2/en/sets/test/076'],
  )
  assert.equal(calls[0].url.searchParams.get('abbreviation.official'), 'eq:MEG')
  assert.deepEqual(
    calls.map((c) => c.options?.cache),
    ['default', 'default', 'no-store', 'no-store'],
  )
  const updated = await catalog.findPrinting(row, signal(), 'refresh')
  assert.deepEqual(updated.card?.pricing, { value: 2 })
  assert.equal((await catalog.findPrinting(row, signal())).card, updated.card)
  assert.equal(calls.length, 5)
})

test('Rechaza impresiones equivocadas, expansiones ambiguas e imágenes externas', async () => {
  const { catalog } = fixture(
    Response.json([set]),
    Response.json({ ...card, localId: '077' }),
    Response.json({ ...card, image: 'https://example.invalid/imagen' }),
  )
  assert.equal((await catalog.findPrinting(row, signal())).error, 'card')
  const result = await catalog.findPrinting(row, signal())
  assert.equal(result.card?.fullImage, null)
  assert.equal(result.card?.thumbnail, null)
  const other = { ...row, number: '076/111' }
  assert.equal((await catalog.findPrinting(other, signal())).error, 'set')
  const warning = await lookupPrinting(catalog, other.code, other.number, signal())
  assert('message' in warning && warning.message.includes('076/132'))
  const ambiguous = fixture(Response.json([set, { ...set, id: 'test-2' }]))
  assert.equal((await ambiguous.catalog.findPrinting(row, signal())).error, 'set')
  assert.equal(ambiguous.calls.length, 1)
})

test('Una cancelación, un error de servicio o una respuesta inválida no disparan otro idioma ni reemplazan el precio', async () => {
  const { catalog, calls } = fixture(
    Response.json([set]),
    Response.json(card),
    new Response('', { status: 503 }),
    Response.json({ name: 'Incompleta' }),
  )
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(catalog.findPrinting(row, controller.signal), { name: 'AbortError' })
  assert.equal(calls.length, 0)
  const first = await catalog.findPrinting(row, signal())
  await assert.rejects(catalog.findPrinting(row, signal(), 'refresh'), /HTTP 503/)
  await assert.rejects(catalog.findPrinting(row, signal(), 'refresh'), /TCGdex/)
  assert.equal((await catalog.findPrinting(row, signal())).card, first.card)
  assert.equal(calls.length, 4)
})

test('Los mazos agrupan consultas por revisión, usan inglés y buscan reimpresiones con filtros', async () => {
  const { catalog, calls } = fixture(
    missing(),
    Response.json([set]),
    missing(),
    Response.json(card),
    Response.json([{ id: 'print', name: 'A & B' }]),
    Response.json(card),
  )
  const batch = catalog.createDeckQueries()
  const [a, b] = await Promise.all([batch.findCard(row, 'old/id'), batch.findCard(row, 'old/id')])
  assert.equal(a?.name, 'Riolu')
  assert.equal(a, b)
  assert.deepEqual(
    calls.map((c) => c.url.pathname),
    ['/v2/en/cards/old%2Fid', '/v2/en/sets', '/v2/en/sets/test/076', '/v2/en/sets/test/76'],
  )
  const reprints = await batch.reprints('A & B', 'standard')
  assert.deepEqual(reprints, [{ id: 'print', name: 'A & B' }])
  assert.equal(calls[4].url.searchParams.get('name'), 'eq:A & B')
  assert.equal(calls[4].url.searchParams.get('legal.standard'), 'true')
  await catalog.createDeckQueries().findCard(row, 'old/id')
  assert.equal(calls.length, 6)
  assert(calls.every((c) => c.options?.cache === 'reload'))
})

test('Un proveedor alternativo resuelve una ficha sin red ni rutas de TCGdex', async () => {
  const provider: CardProvider = {
    name: 'Local',
    sets: async () => [{ id: 'coleccion', official: 132 }],
    printing: async (_id, localId, language) => ({
      name: 'Nombre local',
      localId,
      language,
      expansion: 'Prueba',
      official: 132,
      thumbnail: null,
      fullImage: null,
    }),
    byId: async () => null,
    reprints: async () => [],
  }
  const result = await lookupPrinting(createCatalog(provider), row.code, row.number, signal())
  assert('card' in result && result.name === 'Nombre local')
})
