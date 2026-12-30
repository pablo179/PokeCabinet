import { signIn, openGroup, saveDialog } from './inventoryHelpers'
import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

const mainUrl = 'http://127.0.0.1:5193/'

test('Tema, cuenta y restauración con confirmación segura', async ({ page }) => {
  await signIn(page, mainUrl)
  const theme = await page.locator('html').getAttribute('data-theme')
  await page.click('#themeToggle')
  await page.reload()
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', theme!)
  await expect(page.locator('#offline')).toHaveText(/Sincronizado/)
  await page.context().setOffline(true)
  await expect(page.locator('#offline')).toContainText('Sin conexión')
  await page.context().setOffline(false)
  await expect(page.locator('#offline')).toContainText('Sincronizado')
  await page.click('#installApp')
  await expect(page.locator('dialog[open]')).toContainText('Instalar')
  await page.click('dialog[open] button')
  await page.click('#new')
  await page.fill('#title', 'Carpeta de respaldo')
  await saveDialog(page)
  await expect(page.locator('.tile')).toHaveCount(1)
  await openGroup(page, 'Carpeta de respaldo')
  await page.click('#here')
  await page.fill('#code', 'MEG')
  await page.fill('#number', '076')
  await page.fill('#name', 'Riolu')
  await page.fill('#qty', '3')
  await page.click('#submit')
  await expect(page.locator('#number')).toHaveValue('')
  await page.click('#return')
  await expect(page.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('3')
  await expect(page.locator('#offline')).toContainText('Sincronizado')
  await page.click('#addEnergy')
  await page.fill('dialog[open] input[type=number] >> nth=0', '12')
  await expect(page.locator('dialog[open] output')).toContainText('15')
  await page.click('dialog[open] button[type=submit]')
  await expect(page.locator('#groupCount')).toContainText('15')
  await page.click('#back')
  await page.click('.backup summary')
  const file = page.waitForEvent('download')
  await page.click('#download')
  const backup = await file
  const json = await readFile(await backup.path(), 'utf8')
  const data = JSON.parse(json)
  expect(data.groups).toEqual(['Carpeta de respaldo'])
  expect(data.cards[0].quantity).toBe(3)
  expect(data.basicEnergies[0].quantity).toBe(12)
  const upload = (value: unknown) =>
    page.setInputFiles('#jsonFile', {
      name: 'copia.json',
      mimeType: 'application/json',
      buffer: Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)),
    })
  const revision = () => page.evaluate('store.getSnapshot().inventory.rev')
  const before = Number(await revision())
  expect(before).toBeGreaterThan(0)
  const secret = 'dato-privado@example.invalid'
  const card = data.cards[0]
  const cases: [unknown, string][] = [
    ['{"' + secret + '":', 'JSON válido'],
    [{ ...data, format: secret }, 'Formato no admitido'],
    [{ ...data, version: 3 }, 'Versión no admitida'],
    [{ ...data, groups: [null] }, 'Revisa los grupos'],
    [{ ...data, cards: [null] }, 'lista de cartas'],
    [{ ...data, cards: [{ ...card, locations: [{ group: secret, quantity: 3 }] }] }, 'ubicaciones'],
    [{ ...data, basicEnergies: [null] }, 'energías básicas'],
    [{ ...data, totalQuantity: '3' }, 'números enteros'],
    [{ ...data, cards: [card, card] }, 'cartas duplicadas'],
    [{ ...data, cards: [{ ...card, quantity: 1 }] }, 'suma de sus ubicaciones'],
    [{ ...data, cards: [{ ...card, name: secret }], totalQuantity: 9 }, 'total del respaldo'],
  ]
  async function rejected(value: unknown, message: string) {
    const warning = page.waitForEvent('dialog', { timeout: 5000 })
    const invalid = upload(value)
    const dialog = await warning
    const text = dialog.message()
    await dialog.accept()
    await invalid
    expect(text).toContain(message)
    expect(text).not.toContain(secret)
    expect(text).not.toContain(data.groups[0])
    expect(text).not.toContain('copia.json')
    await expect(page.locator('#modal')).toBeHidden()
    await expect(page.locator('.tile')).toHaveCount(1)
    await expect(page.locator('.tile')).toContainText('Carpeta de respaldo')
    expect(await revision()).toBe(before)
  }
  for (const [value, message] of cases) await rejected(value, message)
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.evaluate(() => {
    File.prototype.text = async () => {
      throw new DOMException('dato-privado@example.invalid', 'NotReadableError')
    }
  })
  await rejected(data, 'No se pudo abrir el archivo')
  await page.evaluate(() => {
    File.prototype.text = async () => {
      throw new SyntaxError('dato-privado@example.invalid')
    }
  })
  await rejected(data, 'error inesperado')
  expect(errors).toContain('Error inesperado al preparar la importación del respaldo.')
  expect(errors.join(' ')).not.toContain(secret)
  await page.evaluate(() => {
    Reflect.deleteProperty(File.prototype, 'text')
  })
  const unchanged = page.waitForEvent('download')
  await page.click('#download')
  const current = JSON.parse(await readFile(await (await unchanged).path(), 'utf8'))
  for (const key of ['groups', 'groupSettings', 'cards', 'basicEnergies', 'totalQuantity'])
    expect(current[key]).toEqual(data[key])
  // La lectura del archivo continúa después de setInputFiles. El diálogo es compartido.
  const confirmation = page.locator('#modal[open] form').filter({
    has: page.getByRole('heading', { name: 'Restaurar inventario' }),
  })
  async function openConfirmation() {
    await upload(data)
    await expect(confirmation).toBeVisible()
  }

  await page.focus('#restore')
  await openConfirmation()
  await expect(page.locator('#cancel')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('#modal')).toBeHidden()
  await expect(page.locator('#restore')).toBeFocused()
  expect(await revision()).toBe(before)
  await openConfirmation()
  await page.click('#cancel')
  await expect(page.locator('#modal')).toBeHidden()
  await expect(page.locator('.tile')).toHaveCount(1)
  await expect(page.locator('.tile')).toContainText('15 cartas')
  expect(await revision()).toBe(before)
  await openConfirmation()
  await confirmation.evaluate((element) => {
    const form = element as HTMLFormElement
    form.requestSubmit()
    form.requestSubmit()
  })
  await expect(page.locator('#modal')).toBeHidden()
  await expect.poll(revision).toBe(before + 1)
  await expect(page.locator('.tile')).toHaveCount(1)
  await expect(page.locator('#offline')).toContainText('Sincronizado')
  await expect(page.locator('.tile')).toContainText('15 cartas')
  await page.reload()
  await expect(page.locator('.tile')).toContainText('15 cartas')
  await page.click('.backup summary')
  const exported = page.waitForEvent('download')
  await page.click('#download')
  const second = await exported
  const again = JSON.parse(await readFile(await second.path(), 'utf8'))
  expect(again.groups).toEqual(data.groups)
  expect(again.totalQuantity).toBe(data.totalQuantity)
  expect(again.cards).toEqual(data.cards)
  expect(again.basicEnergies).toEqual(data.basicEnergies)
  await page.click('#profile summary')
  await page.click('#logout')
  await expect(page.locator('#signin')).toBeVisible()
  await expect(page.locator('.tile')).toHaveCount(0)
})
