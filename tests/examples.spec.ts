import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const palette = JSON.parse(readFileSync('public/poke-assets/palette.json', 'utf8'))
const names = ['Planta', 'Fuego', 'Agua', 'Rayo', 'Psíquica', 'Lucha', 'Oscura', 'Metálica']
const icons = ['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'dark', 'metal']
for (const theme of ['light', 'dark'] as const) {
  test('Energías y cantidades en ' + theme, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.goto('/')
    const deck = page.getByRole('article').filter({ hasText: 'Bosque' })
    const open = deck.getByText('Administrar energías básicas')
    const modal = page.getByRole('dialog')
    const save = modal.getByText('Guardar', { exact: true })
    const fields = modal.getByRole('spinbutton')
    await expect(deck).toContainText('60/60 · Cantidad completa')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const variables = await page.evaluate(() =>
      Object.fromEntries(
        [...getComputedStyle(document.documentElement)]
          .filter((k) => k.startsWith('--'))
          .map((k) => [
            k.slice(2),
            getComputedStyle(document.documentElement).getPropertyValue(k).trim(),
          ]),
      ),
    )
    expect(variables).toMatchObject(palette.themes[theme])
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: width === 320 ? 590 : 880 })
      await open.tap()
      await expect(fields).toHaveCount(8)
      await expect(modal.getByText('Cancelar')).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      expect(await modal.evaluate((e) => e.contains(document.activeElement))).toBe(true)
      await page.keyboard.press('Tab')
      for (const [i, name] of names.entries()) {
        await expect(modal.getByLabel(name, { exact: true })).toHaveValue(String([8, 0, 4][i] ?? 0))
        await expect(modal.locator('img').nth(i)).toHaveAttribute(
          'src',
          '/poke-assets/energy-' + icons[i] + '.svg',
        )
      }
      const first = await fields.nth(0).boundingBox()
      const second = await fields.nth(1).boundingBox()
      expect(first!.y === second!.y).toBe(width > 700)
      expect(await modal.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
      expect(
        await page
          .locator('article button,dialog[open] button,dialog[open] input')
          .evaluateAll((elements) =>
            elements.every(
              (el) =>
                el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44,
            ),
          ),
      ).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      )
      await fields.nth(0).fill('999999')
      await expect(modal.getByLabel('Sumar una copia de Planta')).toBeDisabled()
      await fields.nth(0).fill('1.5')
      await expect(save).toBeDisabled()
      for (const [i, field] of (await fields.all()).entries()) await field.fill(String(i + 10))
      await expect(modal.getByRole('status')).toContainText(
        '108 energías básicas · Total del grupo: 156 cartas',
      )
      await modal.getByText('Cancelar').tap()
      await expect(open).toBeFocused()
      await expect(deck).toContainText('Guardados: 0')
    }
    await open.click()
    expect(
      await fields.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value)),
    ).toEqual(['8', '0', '4', '0', '0', '0', '0', '0'])
    await fields.nth(0).fill('0')
    await modal.getByLabel('Sumar una copia de Agua').tap()
    await save.click()
    await expect(deck).toContainText('Guardados: 1')
    await expect(deck).toContainText('53/60 · Faltan 7 cartas')
    await expect(deck.getByText('Planta 8')).toHaveCount(0)
    await deck.getByText('Agua 5').click()
    await expect(fields.nth(2)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(deck.getByText('Agua 5')).toBeFocused()
    await expect(deck).toContainText('Guardados: 1')
  })
}
test('Cantidad exacta, límites, teclado y última copia', async ({ page }) => {
  await page.goto('/')
  const cards = page.getByRole('article')
  const card = cards.first()
  const center = card.getByTitle('Ajustar cantidad')
  await expect(cards.nth(1).getByLabel(/Sumar una copia/)).toBeDisabled()
  await expect(cards.nth(2).locator('button:disabled')).toHaveCount(3)
  await center.focus()
  await page.keyboard.press('Enter')
  const amount = page.getByRole('spinbutton')
  await expect(amount).toBeFocused()
  await amount.fill('7')
  await page.keyboard.press('Enter')
  await expect(center).toHaveText('7')
  await expect(center).toBeFocused()
  await card.getByLabel(/Sumar una copia/).tap()
  await expect(center).toHaveText('8')
  await center.tap()
  await amount.fill('1')
  await page.getByText('Guardar', { exact: true }).click()
  page.once('dialog', (d) => d.dismiss())
  await card.getByLabel(/Restar una copia/).click()
  await expect(center).toHaveText('1')
  page.once('dialog', (d) => d.accept())
  await card.getByLabel(/Restar una copia/).click()
  await expect(card.getByText('Restaurar copia')).toBeVisible()
})
test('El tema del sistema se usa hasta elegir un modo', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByText('Cambiar tema').click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})
