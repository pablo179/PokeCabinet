import { test, expect } from '@playwright/test'
import { signIn, openGroup, saveDialog } from './inventoryHelpers'

test('MEG 076 y 76, borrador en vista dividida y siete copias en dos ubicaciones', async ({
  page,
}) => {
  await signIn(page, 'http://127.0.0.1:5193/')
  for (const name of ['Origen', 'Destino']) {
    await page.click('#new')
    await page.fill('#title', name)
    await saveDialog(page)
  }
  await openGroup(page, 'Origen')
  await page.setViewportSize({ width: 1023, height: 600 })
  await page.click('#here')
  await page.fill('#code', 'MEG')
  for (const [number, qty] of [
    ['076', '3'],
    ['76', '1'],
  ]) {
    await page.fill('#number', number)
    await page.fill('#name', 'Riolu')
    await page.fill('#qty', qty)
    await page.click('#submit')
    await expect(page.locator('#number')).toHaveValue('')
  }
  await page.fill('#number', '077')
  await page.fill('#name', 'Borrador')
  const panel = page.locator('#destinationPanel')
  await expect(panel).toBeHidden()
  await page.setViewportSize({ width: 1024, height: 600 })
  await expect(panel).toBeVisible()
  const quantity = panel.locator('.cardActions [title="Ajustar cantidad"]')
  await expect(quantity).toHaveText('4')
  for (const id of ['#entry', '#destinationPanel']) {
    await expect(page.locator(id)).toHaveCSS('overflow-y', 'auto')
    await expect(page.locator(id)).toHaveCSS('overscroll-behavior-y', 'contain')
  }
  await expect(page.locator('#offline')).toContainText('Sincronizado')
  await panel.locator('.cardActions [aria-label^="Sumar una copia"]').click()
  await expect(quantity).toHaveText('5')
  await page.setViewportSize({ width: 1023, height: 600 })
  await expect(panel).toBeHidden()
  await expect(page.locator('#name')).toHaveValue('Borrador')
  await expect(page.locator('#number')).toHaveValue('077')
  await page.click('#return')
  await page.click('.cardActions [title="Ajustar cantidad"]')
  await page.fill('dialog[open] [name=quantity]', '7')
  await page.click('dialog[open] button[type=submit]')
  await expect(page.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('7')
  await page.click('[data-move]')
  await page.selectOption('#target', { label: 'Destino' })
  await page.fill('#amount', '2')
  await saveDialog(page)
  await expect(page.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('5')
  await page.click('#back')
  await page.click('#general')
  await expect(page.locator('#list .qty')).toHaveText('7')
  await expect(page.locator('#list')).toContainText('Origen 5')
  await expect(page.locator('#list')).toContainText('Destino 2')
})
import { readFile } from 'node:fs/promises'

test('48 cartas y 12 energías: cancelación y guardado entre sesiones', async ({
  browser,
  page,
}) => {
  const email = await signIn(page, 'http://127.0.0.1:5193/')
  expect(email).toBeTruthy()
  const other = await browser.newPage()
  try {
    await signIn(other, 'http://127.0.0.1:4193/', email!)
    await page.click('#new')
    await page.fill('#title', 'Mazo de aceptación')
    await page.selectOption('#kind', 'casual')
    await saveDialog(page)
    for (const device of [page, other]) await openGroup(device, 'Mazo de aceptación')
    await page.click('#here')
    await page.fill('#code', 'MEG')
    await page.fill('#number', '076')
    await page.fill('#name', 'Riolu')
    await page.fill('#qty', '48')
    await page.click('#submit')
    await expect(page.locator('#number')).toHaveValue('')
    await page.click('#return')
    await expect(other.locator('.groupTitle .deckSize')).toContainText('48/60')
    await expect(page.locator('#offline')).toContainText('Sincronizado')
    await page.click('#addEnergy')
    const inputs = page.locator('dialog[open] input[type=number]')
    await expect(inputs).toHaveCount(8)
    for (let i = 0; i < 8; i++) await inputs.nth(i).fill(String(i + 1))
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    for (const device of [page, other]) {
      await device.click('#addEnergy')
      const values = device.locator('dialog[open] input[type=number]')
      for (let i = 0; i < 8; i++) await expect(values.nth(i)).toHaveValue('0')
      await device.getByRole('button', { name: 'Cancelar', exact: true }).click()
    }
    await page.click('#addEnergy')
    await inputs.nth(0).fill('7')
    await inputs.nth(2).fill('5')
    await page.click('dialog[open] button[type=submit]')
    await expect(other.locator('.groupTitle .deckSize.done')).toContainText('60/60')
    await expect.poll(() => other.evaluate('store.getSnapshot().value?.total')).toBe(48)
    const file = page.waitForEvent('download')
    await page.click('#download')
    const data = JSON.parse(await readFile(await (await file).path(), 'utf8'))
    expect(data.totalQuantity).toBe(60)
    expect(data.cards[0].quantity).toBe(48)
    expect(data.basicEnergies.map((e: { quantity: number }) => e.quantity).sort()).toEqual([5, 7])
    await other.click('#back')
    await expect(other.locator('#collectionTitle + b')).toHaveText('48')
    await other.click('#general')
    await expect(other.locator('#list .qty')).toHaveText('48')
  } finally {
    await other.close()
  }
})

test('Colección, informal y los dos formatos oficiales permiten editar con avisos', async ({
  page,
}) => {
  await signIn(page, 'http://127.0.0.1:5193/')
  for (const [name, kind, format] of [
    ['Archivo', 'collection', ''],
    ['Amigos', 'casual', ''],
    ['Liga', 'official', 'standard'],
    ['Torneo', 'official', 'expanded'],
  ]) {
    await page.click('#new')
    await page.fill('#title', name)
    await page.selectOption('#kind', kind)
    if (format) await page.selectOption('#formatField select', format)
    await saveDialog(page)
    await openGroup(page, name)
    await expect(page.locator('#deckReview')).toHaveCount(kind === 'collection' ? 0 : 1)
    if (format)
      await expect(page.locator('.groupTitle .deckSource')).toContainText(
        format === 'standard' ? 'Estándar' : 'Expandido',
      )
    if (kind !== 'collection')
      await expect(page.locator('.groupTitle .deckSize')).toContainText('0/60')
    await page.click('#here')
    await expect(page.locator('#number')).toBeEditable()
    await page.click('#return')
    await page.click('#back')
  }
})
function signal<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

test('Una revisión obsoleta no sobrescribe el ajuste confirmado', async ({ browser, page }) => {
  const email = await signIn(page, 'http://127.0.0.1:5193/')
  expect(email).toBeTruthy()
  const other = await browser.newPage()
  const resume = signal<void>()
  try {
    await signIn(other, 'http://127.0.0.1:4193/', email!)
    await page.click('#new')
    await page.fill('#title', 'Conflicto')
    await saveDialog(page)
    await openGroup(page, 'Conflicto')
    await page.click('#here')
    await page.fill('#code', 'MEG')
    await page.fill('#number', '076')
    await page.fill('#name', 'Riolu')
    await page.click('#submit')
    await expect(page.locator('#number')).toHaveValue('')
    await page.click('#return')
    await openGroup(other, 'Conflicto')
    const qty = '.cardActions [title="Ajustar cantidad"]'
    const plus = '.cardActions [aria-label^="Sumar una copia"]'
    for (const device of [page, other]) {
      await expect(device.locator(qty)).toHaveText('1')
      await expect(device.locator('#offline')).toContainText('Sincronizado')
    }
    // Detener solo la lectura de la transacción B. Las suscripciones siguen activas.
    const started = signal<void>()
    await other.route(
      '**/documents:batchGet*',
      async (route) => {
        started.resolve()
        await resume.promise
        await route.continue()
      },
      { times: 1 },
    )
    const conflict = signal<string>()
    other.once('dialog', async (dialog) => {
      conflict.resolve(dialog.message())
      await dialog.accept()
    })
    await other.click(plus)
    await started.promise
    await page.click(qty)
    await page.fill('dialog[open] [name=quantity]', '7')
    await page.click('dialog[open] button[type=submit]')
    await expect(page.locator(qty)).toHaveText('7')
    await expect(page.locator('#offline')).toContainText('Sincronizado')
    resume.resolve()
    await expect(conflict.promise).resolves.toMatch(/modificó el inventario/)
    await expect(other.locator(qty)).toHaveText('7')
    await other.reload()
    await openGroup(other, 'Conflicto')
    await expect(other.locator(qty)).toHaveText('7')
    await expect(page.locator(qty)).toHaveText('7')
  } finally {
    resume.resolve()
    await other.close()
  }
})
