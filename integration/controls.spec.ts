import { test, expect, type Page } from '@playwright/test'
import { signIn, openGroup, saveDialog } from './inventoryHelpers'
import { readFileSync } from 'node:fs'

test.use({ hasTouch: true })
async function prepare(page: Page, qty = 48) {
  await signIn(page, '/')
  await page.click('#new')
  await page.fill('#title', 'Bosque')
  await page.selectOption('#kind', 'casual')
  await saveDialog(page)
  await openGroup(page, 'Bosque')
  await page.click('#here')
  await page.fill('#code', 'MEG')
  await page.fill('#number', '076')
  await page.fill('#name', 'Carta de prueba')
  await page.fill('#qty', String(qty))
  await page.click('#submit')
  await expect(page.locator('#number')).toHaveValue('')
  await page.click('#return')
  await expect(page.locator('.cardActions [title]')).toHaveText(String(qty))
  await expect(page.locator('#offline')).toContainText('Sincronizado')
}
const revision = (page: Page) => page.evaluate<number>('store.getSnapshot().inventory.rev')

const palette = JSON.parse(readFileSync('public/poke-assets/palette.json', 'utf8'))
const names = ['Planta', 'Fuego', 'Agua', 'Rayo', 'Psíquica', 'Lucha', 'Oscura', 'Metálica']
const icons = ['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'dark', 'metal']
for (const theme of ['light', 'dark'] as const) {
  test('Energías y cantidades en ' + theme, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await prepare(page)
    const deck = page.locator('.groupTitle')
    const open = page.locator('#addEnergy')
    await expect(deck).toContainText('48/60')
    await open.click()
    const initial = page.locator('dialog[open] input[type=number]')
    await initial.nth(0).fill('8')
    await initial.nth(2).fill('4')
    await page.click('dialog[open] button[type=submit]')
    await expect(initial).toHaveCount(0)
    await expect(deck.locator('.deckSize.done')).toContainText('60/60')
    await expect(page.locator('#offline')).toHaveText(/Sincronizado/)
    const before = await revision(page)
    const modal = page.getByRole('dialog')
    const save = modal.getByText('Guardar', { exact: true })
    const fields = modal.getByRole('spinbutton')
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
      await expect(modal.getByText('Cancelar', { exact: true })).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      expect(await modal.evaluate((e) => e.contains(document.activeElement))).toBe(true)
      await page.keyboard.press('Tab')
      for (const [i, name] of names.entries()) {
        await expect(modal.getByLabel(name, { exact: true })).toHaveValue(String([8, 0, 4][i] ?? 0))
        await expect(modal.locator('label img').nth(i)).toHaveAttribute(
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
          .locator('.cardActions button,dialog[open] button,dialog[open] input')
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
      await expect(modal.getByLabel(/Sumar una copia de Planta/)).toBeDisabled()
      await expect(modal.getByLabel(/Restar una copia de Planta/)).toBeDisabled()
      await expect(save).toBeDisabled()
      for (const [i, field] of (await fields.all()).entries()) await field.fill(String(i + 10))
      await expect(modal.getByRole('status')).toContainText(
        '108 energías básicas · Total del grupo: 156 cartas',
      )
      await modal.getByText('Cancelar').tap()
      await expect(open).toBeFocused()
      expect(await revision(page)).toBe(before)
    }
    await open.click()
    expect(
      await fields.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value)),
    ).toEqual(['8', '0', '4', '0', '0', '0', '0', '0'])
    await fields.nth(0).fill('0')
    await modal.getByLabel('Sumar una copia de Agua').tap()
    await save.click()
    await expect.poll(() => revision(page)).toBe(before + 1)
    await expect(deck).toContainText('53/60')
    await expect(page.getByText('Planta 8')).toHaveCount(0)
    await page.getByText('Agua 5').click()
    await expect(fields.nth(2)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByText('Agua 5')).toBeFocused()
    await expect.poll(() => revision(page)).toBe(before + 1)
  })
}
test('Cantidad exacta, límites, teclado y última copia', async ({ page }) => {
  await prepare(page, 1)
  const card = page.locator('.cardActions')
  const center = card.getByTitle('Ajustar cantidad')
  await center.focus()
  await page.keyboard.press('Enter')
  const amount = page.locator('dialog[open] [name=quantity]')
  await expect(amount).toBeFocused()
  await amount.fill('999999999')
  await page.keyboard.press('Enter')
  await expect(center).toHaveText('999999999')
  await expect(card.getByLabel(/Sumar una copia/)).toBeDisabled()
  await center.click()
  await amount.fill('7')
  await page.keyboard.press('Enter')
  await expect(center).toHaveText('7')
  await expect(center).toBeFocused()
  await card.getByLabel(/Sumar una copia/).tap()
  await expect(center).toHaveText('8')
  await expect(page.locator('#offline')).toHaveText(/Sincronizado/)
  await center.tap()
  await amount.fill('1')
  await page.locator('dialog[open] button[type=submit]').click()
  await expect(center).toHaveText('1')
  page.once('dialog', (d) => d.dismiss())
  await card.getByLabel(/Restar una copia/).click()
  await expect(center).toHaveText('1')
  page.once('dialog', (d) => d.accept())
  await card.getByLabel(/Restar una copia/).click()
  await expect(card).toHaveCount(0)
})
test('El tema del sistema se usa hasta elegir un modo', async ({ page }) => {
  const root = page.locator('html')
  const toggle = page.locator('#themeToggle')
  const meta = page.locator('meta[name="theme-color"]')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(toggle).toHaveAccessibleName('Cambiar a modo oscuro')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(meta).toHaveAttribute('content', '#202827')
  await expect(toggle).toHaveAccessibleName('Cambiar a modo claro')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(toggle).toBeFocused()
  await expect(toggle).toHaveAccessibleName('Cambiar a modo oscuro')
  await expect(meta).toHaveAttribute('content', '#F3F2ED')
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveAttribute('data-theme', 'light')
})

test('El HTML compilado aplica la preferencia antes del módulo principal', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript((key) => localStorage.setItem(key, 'dark'), 'pokecabinet.theme')
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.goto('http://127.0.0.1:4193/')
  await expect(page.locator('header button')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#202827')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await page.unroute('**/assets/*.js')
  await page.setViewportSize({ width: 320, height: 640 })
  await page.reload()
  const toggle = page.locator('#themeToggle')
  for (const mode of ['dark', 'light']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', mode)
    await expect(toggle).toHaveAccessibleName(
      mode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro',
    )
    await expect(toggle.locator('svg > :visible')).toHaveCount(1)
    await expect(toggle.locator(mode === 'dark' ? 'g' : 'path').first()).toBeVisible()
    await expect(page.locator('header')).toHaveCSS('gap', '4px')
    await expect(page.locator('header')).toHaveCSS('font-size', '20px')
    await expect(page.locator('#installApp svg')).toBeVisible()
    await expect(page.locator('#installApp span')).toBeHidden()
    await expect(toggle).toHaveCSS('width', '44px')
    await expect(toggle).toHaveCSS('height', '44px')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await toggle.click()
  }
})

test('El modo manual se mantiene en la pestaña con almacenamiento bloqueado', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Acceso denegado', 'SecurityError')
      },
    })
  })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  const toggle = page.locator('#themeToggle')
  await expect(toggle).toHaveAccessibleName('Cambiar a modo claro')
  await toggle.click()
  await page.emulateMedia({ colorScheme: 'light' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(toggle).toHaveAccessibleName('Cambiar a modo oscuro')
})
