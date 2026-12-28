import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { energyTypes } from '../src/features/energies/energyTypes.ts'

test('Recursos de instalación y energías', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  const expected = new Set(['icon-192', 'icon-512', 'maskable-192', 'maskable-512'])
  for (const { src, sizes, purpose } of manifest.icons) {
    const size = Number(sizes.split('x')[0])
    const kind = purpose === 'maskable' ? 'maskable' : 'icon'
    assert.equal(src, 'poke-assets/' + kind + '-' + size + '.png')
    assert(expected.delete(kind + '-' + size), src)
    const png = readFileSync('public/' + src)
    assert.equal(png.readUInt32BE(16), size, src)
    assert.equal(png.readUInt32BE(20), size, src)
  }
  assert.equal(expected.size, 0)
  assert.equal(new Set(energyTypes.map((t) => t.icon)).size, 8)
  for (const { icon } of energyTypes)
    assert.match(readFileSync('public' + icon, 'utf8'), /<svg\b[^>]*viewBox=/)
})
