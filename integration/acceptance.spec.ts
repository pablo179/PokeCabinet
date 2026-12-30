import { test, expect } from '@playwright/test'
import { chooseAccount, signIn, openGroup, saveDialog } from './inventoryHelpers'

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
    const warning = page.locator('#warning')
    const submit = page.locator('#submit')
    if (number === '076') {
      await expect(warning).toBeEmpty()
      await expect(submit).toHaveText('Guardar carta')
    } else {
      await expect(warning).toContainText('Ya registrada · Riolu')
      await expect(warning).toContainText('Origen 3')
      await expect(warning).toContainText('Total de esta carta: 3 → 4')
      await expect(submit).toHaveText('Sumar 1 carta')
      await page.fill('#qty', '0')
      await expect(warning).toContainText('3 → 3')
      await expect(submit).toHaveText('Sumar 0 cartas')
      await submit.click()
      await expect(page.locator('#qty:invalid')).toHaveCount(1)
      await page.click('#more')
      await page.click('#more')
      await expect(submit).toHaveText('Sumar 2 cartas')
      await page.click('#less')
      await expect(submit).toHaveText('Sumar 1 carta')
      await page.selectOption('#dest', { label: 'Destino' })
      await expect(warning).toContainText('Se sumarán 1 en Destino.')
      await expect(page.locator('#name')).toHaveValue('Riolu')
      await page.selectOption('#dest', { label: 'Origen' })
    }
    await submit.click()
    await expect(page.locator('#number')).toHaveValue('')
    await expect(page.locator('#number')).toBeFocused()
    await expect(warning).toBeEmpty()
    await expect(submit).toHaveText('Guardar carta')
  }
  await page.fill('#number', '077')
  await page.fill('#name', 'Borrador')
  await page.click('#add')
  await expect(page.locator('#number')).toBeFocused()
  await expect(page.locator('#name')).toHaveValue('Borrador')
  await expect(page.locator('#number')).toHaveValue('077')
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
  await page.fill('#find', 'MEG')
  await page.selectOption('#filter-code', 'MEG')
  await page.selectOption('#order', '-modified')
  await page.click('.cardActions [title="Ajustar cantidad"]')
  await page.fill('dialog[open] [name=quantity]', '7')
  await page.click('dialog[open] button[type=submit]')
  await expect(page.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('7')
  await expect(page.locator('#find')).toHaveValue('MEG')
  await expect(page.locator('#filter-code')).toHaveValue('MEG')
  await expect(page.locator('#order')).toHaveValue('-modified')
  await expect(page.locator('#matches')).toHaveText('7 cartas de 7')
  await page.click('[data-move]')
  await page.selectOption('#target', { label: 'Destino' })
  const amount = page.getByLabel('Copias a mover', { exact: true })
  const minus = page.locator('#modal').getByRole('button', { name: /Restar una copia/ })
  const plus = page.locator('#modal').getByRole('button', { name: /Sumar una copia/ })
  await expect(amount).toHaveValue('1')
  await expect(minus).toBeDisabled()
  await amount.fill('6')
  await plus.click()
  await expect(amount).toHaveValue('7')
  await expect(plus).toBeDisabled()
  await minus.click()
  await expect(amount).toHaveValue('6')
  await amount.fill('1')
  await plus.click()
  await expect(amount).toHaveValue('2')
  await saveDialog(page)
  await expect(page.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('5')
  await page.click('#back')
  await page.click('#general')
  await expect(page.locator('#list .qty')).toHaveText('7')
  await expect(page.locator('#list')).toContainText('Origen 5')
  await expect(page.locator('#list')).toContainText('Destino 2')
  await page.click('#back')
  await openGroup(page, 'Origen')
  await page.click('#here')
  await page.fill('#code', 'MEG')
  await page.locator('#number').pressSequentially('076132')
  await expect(page.locator('#number')).toHaveValue('076/132')
  await expect(page.locator('#number')).toBeFocused()
  await expect(page.locator('#warning')).toContainText('Origen 5')
  await expect(page.locator('#warning')).toContainText('Destino 2')
  await expect(page.locator('#warning')).toContainText('7 → 8')
  await page.click('#new')
  await page.fill('#title', 'Caja <b> & más')
  await saveDialog(page)
  await expect(page.locator('#warning')).toContainText('Se sumarán 1 en Caja <b> & más.')
  await expect(page.locator('#warning b')).toHaveCount(1)
  await expect(page.locator('#number')).toHaveValue('076/132')
})
test('El panel conserva la búsqueda y el orden al añadir y permite ajustar otro grupo sin perder el borrador', async ({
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
  await page.setViewportSize({ width: 1024, height: 600 })
  const panel = page.locator('#destinationPanel')
  const search = panel.locator('#find')
  const order = panel.locator('#order')
  await search.fill('MEG')
  await order.selectOption('modified')
  await page.fill('#number', '076')
  await page.fill('#name', 'Ficha')
  await page.click('#submit')
  const quantity = panel.locator('.cardActions [title="Ajustar cantidad"]')
  await expect(quantity).toHaveText('1')
  await expect(search).toHaveValue('MEG')
  await panel.locator('#filter-code').selectOption('MEG')
  await page.fill('#number', '076')
  await page.fill('#qty', '2')
  await page.setViewportSize({ width: 1024, height: 360 })
  const scroll = await panel.evaluate((element) => {
    element.scrollTop = 40
    return element.scrollTop
  })
  expect(scroll).toBeGreaterThan(0)
  await page.click('#submit')
  await expect(page.locator('#number')).toHaveValue('')
  await expect(page.locator('#number')).toBeFocused()
  await expect(page.locator('#code')).toHaveValue('MEG')
  await expect(page.locator('#qty')).toHaveValue('1')
  await expect(quantity).toHaveText('3')
  await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBe(scroll)
  await expect(page.locator('#dest option:checked')).toHaveText('Origen')
  await expect(order).toHaveValue('modified')
  await expect(search).toHaveValue('MEG')
  await expect(panel.locator('#filter-code')).toHaveValue('MEG')
  await page.fill('#number', '076')
  await page.fill('#name', 'Segunda edición')
  await page.fill('#qty', '3')
  await page.selectOption('#dest', { label: 'Destino' })
  await expect(panel.locator('h2')).toHaveText('Destino')
  await expect(search).toHaveValue('')
  await expect(order).toHaveValue('-modified')
  await expect(quantity).toHaveCount(0)
  await page.selectOption('#dest', { label: 'Origen' })
  await expect(quantity).toHaveText('3')
  await expect(page.locator('#offline')).toContainText('Sincronizado')
  await search.fill('MEG')
  await panel.locator('.cardActions [aria-label^="Sumar una copia"]').click()
  await expect(quantity).toHaveText('4')
  await expect(page.locator('#number')).toHaveValue('076')
  await expect(page.locator('#qty')).toHaveValue('3')
  await expect(search).toHaveValue('MEG')
  await page.setViewportSize({ width: 1023, height: 600 })
  await expect(panel).toBeHidden()
  await page.setViewportSize({ width: 1024, height: 600 })
  await expect(search).toHaveValue('MEG')
  await expect(page.locator('#name')).toHaveValue('Segunda edición')
  await expect(page.locator('#warning')).toContainText('4 → 7')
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

test('Una consulta tardía respeta la edición manual y se puede guardar sin red', async ({
  page,
}) => {
  await signIn(page, 'http://127.0.0.1:5193/')
  await page.click('#new')
  await page.fill('#title', 'Ensayo')
  await saveDialog(page)
  await openGroup(page, 'Ensayo')
  await page.click('#here')
  const code = page.locator('#code'),
    number = page.locator('#number'),
    name = page.locator('#name'),
    info = page.locator('#lookup')
  await code.fill('mega evolution')
  await code.press('ArrowDown')
  await expect(page.locator('#suggestions button').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(code).toBeFocused()
  await expect(page.locator('#suggestions')).toBeHidden()
  await code.fill('meg')
  await code.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(number).toBeFocused()
  await expect(code).toHaveValue('MEG')
  let release!: () => void
  const slow = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('https://api.tcgdex.net/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/sets')) return route.fulfill({ json: [{ id: 'ficticia' }] })
    const localId = path.split('/').at(-1)!
    if (localId === '091') await slow
    if (localId === '093') return route.abort()
    await route.fulfill({
      json: {
        localId,
        name: 'Ficha ' + localId,
        set: { name: 'Prueba', cardCount: { official: 132 } },
      },
    })
  })
  const request = page.waitForRequest((r) => r.url().endsWith('/091'))
  await number.fill('091')
  await request
  try {
    await number.fill('092')
    await name.fill('Nombre manual')
    await expect(info).toContainText('Ficha 092')
    await expect(info).toContainText('Imagen no disponible')
  } finally {
    release()
  }
  await number.fill('093')
  await expect(info).toContainText('manualmente')
  await expect(name).toHaveValue('Nombre manual')
  await expect(info).not.toContainText('Ficha 091')
  await page.click('#submit')
  await expect(number).toHaveValue('')
  await expect(number).toBeFocused()
  await page.click('#return')
  await expect(page.locator('#list')).toContainText('Nombre manual')
})

test('Cambiar de cuenta mientras una lectura está en curso descarta el resultado anterior', async ({
  page,
}) => {
  const original = await signIn(page, 'http://127.0.0.1:5193/')
  const started = signal<void>()
  const resume = signal<void>()
  await page.route(
    '**/documents:batchGet*',
    async (route) => {
      const response = await route.fetch()
      started.resolve()
      await resume.promise
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  try {
    await page.click('#new')
    await page.fill('#title', 'Grupo de la primera cuenta')
    await page.click('#modal .primary')
    await started.promise
    await expect.poll(() => page.evaluate('store.getSnapshot().busy')).toBe(true)
    // Una salida desde otra pestaña también puede ocurrir mientras la operación está en curso.
    await page.evaluate('auth.signOut()')
    await expect(page.locator('#signin')).toBeVisible()
    await expect(page.locator('#modal')).toBeHidden()
    expect(await page.evaluate('store.getSnapshot().inventory')).toBeNull()
    const next = await chooseAccount(page)
    expect(next).not.toEqual(original)
    const finished = page.waitForResponse('**/documents:batchGet*')
    resume.resolve()
    await finished
    await expect(page.locator('#account')).toHaveText(next!)
    await expect(page.locator('#collectionTitle + b')).toHaveText('0')
    await expect(page.locator('#modal')).toBeHidden()
    await expect(page.locator('#app')).not.toContainText('Grupo de la primera cuenta')
    await page.reload()
    await expect(page.locator('#collectionTitle + b')).toHaveText('0')
  } finally {
    resume.resolve()
  }
})

test('Intercambiar con el bulk guarda los dos sentidos en una sola revisión', async ({ page }) => {
  await signIn(page, 'http://127.0.0.1:5193/')
  await page.setViewportSize({ width: 360, height: 740 })
  for (const title of ['Mazo', 'Bulk', 'Vacío']) {
    await page.click('#new')
    await page.fill('#title', title)
    await saveDialog(page)
  }
  for (const [group, number, name, qty] of [
    ['Bulk', '076', 'Riolu', '2'],
    ['Mazo', '077', 'Lucario', '3'],
  ]) {
    await openGroup(page, group)
    await page.click('#here')
    await page.fill('#code', 'MEG')
    await page.fill('#number', number)
    await page.fill('#name', name)
    await page.fill('#qty', qty)
    await page.click('#submit')
    await expect(page.locator('#number')).toHaveValue('')
    await page.click('#return')
    if (group === 'Bulk') await page.click('#back')
  }
  const revision = () => page.evaluate<number>('store.getSnapshot().inventory.rev')
  const before = await revision()
  const modal = page.locator('#modal')
  const swap = modal.getByRole('button', { name: 'Intercambiar', exact: true })
  await page.click('[data-move]')
  await page.selectOption('#target', { label: 'Bulk' })
  await modal.getByLabel('Intercambiar por otra carta').check()
  await expect(swap).toBeDisabled()
  await modal.getByRole('searchbox').fill('076')
  await modal.getByRole('button', { name: /Riolu/ }).click()
  await page.selectOption('#target', { label: 'Vacío' })
  await expect(swap).toBeDisabled()
  await expect(modal).toContainText('no tiene otras cartas')
  await page.selectOption('#target', { label: 'Bulk' })
  await modal.getByRole('searchbox').fill('riolu')
  await modal.getByRole('button', { name: /Riolu/ }).click()
  await modal.getByRole('button', { name: /Sumar una copia/ }).click()
  await expect(modal.locator('#amount')).toHaveValue('2')
  await expect(modal.getByRole('button', { name: /Sumar una copia/ })).toBeDisabled()
  await swap.click()
  await expect(modal).toBeHidden()
  await expect.poll(revision).toBe(before + 1)
  await expect(page.locator('#offline')).toContainText('Sincronizado')
  const quantity = (name: string) =>
    page.locator('#list article').filter({ hasText: name }).locator('[title="Ajustar cantidad"]')
  await expect(quantity('Lucario')).toHaveText('1')
  await expect(quantity('Riolu')).toHaveText('2')
  await page.click('#back')
  await openGroup(page, 'Bulk')
  await expect(quantity('Lucario')).toHaveText('2')
  await expect(quantity('Riolu')).toHaveCount(0)
})
