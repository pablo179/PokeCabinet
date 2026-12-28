import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const { themes } = JSON.parse(readFileSync('public/poke-assets/palette.json', 'utf8'))
function luminance(hex) {
  assert.match(hex, /^#[\da-f]{6}$/i)
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((pair) => {
      const c = parseInt(pair, 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
for (const theme of ['light', 'dark'])
  test('Contraste ' + theme, () => {
    const colors = themes[theme]
    function check(fg, bg, min = 4.5) {
      const a = luminance(colors[fg]),
        b = luminance(colors[bg])
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      assert(ratio >= min, theme + ' ' + fg + '/' + bg + ': ' + ratio.toFixed(2) + ' < ' + min)
    }
    for (const bg of ['background', 'surface', 'surfaceElevated']) {
      for (const fg of ['textPrimary', 'textSecondary', 'success', 'danger', 'warning', 'info'])
        check(fg, bg)
      for (const fg of ['borderControl', 'focus']) check(fg, bg, 3)
    }
    for (const bg of ['primary', 'primaryHover', 'primaryActive']) check('onPrimary', bg)
    check('onCollectionBanner', 'collectionBanner')
    check('onInventoryBanner', 'inventoryBanner')
  })
