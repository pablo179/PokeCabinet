import assert from 'node:assert/strict'
import test from 'node:test'
import { createPriceLine } from '../src/features/pricing/priceLine.ts'

test('El precio por copia refleja la última ficha y solo detalla la fuente al solicitarlo', () => {
  const prices = new Map<string, { cents: number; amount: number; unit: 'USD' | 'EUR' }>()
  const line = createPriceLine((key) => prices.get(key), { USD: 19.21, EUR: 21.71 })
  const key = 'MEG-076'
  assert.equal(line(key), 'Sin precio de referencia')
  assert.equal(line(key, true), 'Sin precio de referencia')

  prices.set(key, { cents: 192100, amount: 100, unit: 'USD' })
  assert.equal(line(key), '≈ $1,921.00 MXN por copia')
  assert.equal(
    line(key, true),
    '≈ $1,921.00 MXN por copia · TCGplayer 100 USD × 19.21 MXN (tasa fija de referencia 2025)',
  )

  prices.set(key, { cents: 2171, amount: 1, unit: 'EUR' })
  assert.equal(
    line(key, true),
    '≈ $21.71 MXN por copia · Cardmarket 1 EUR × 21.71 MXN (tasa fija de referencia 2025)',
  )
  assert.equal(line('otra'), 'Sin precio de referencia')
})
