import { test } from 'node:test'
import assert from 'node:assert/strict'
import { energyTypes, energyCount } from '../src/features/energies/energyTypes.ts'

test('Solo se suman los ocho tipos básicos, incluso con cantidades parciales', () => {
  assert.equal(energyTypes.length, 8)
  assert.equal(energyCount({}), 0)
  const quantities = { Planta: 5, Metálica: 2, Especial: 3 }
  assert.equal(energyCount(quantities), 7)
  assert.equal(energyCount(Object.fromEntries(energyTypes.map(({ name }) => [name, 2]))), 16)
})
