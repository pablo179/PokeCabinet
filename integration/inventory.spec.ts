import { signIn, openGroup, saveDialog } from './inventoryHelpers'
import { readFile } from 'node:fs/promises'
import pilot from '../firebase.pilot.json' with { type: 'json' }
import { test, expect, type Page } from '@playwright/test'

const mainUrl = 'http://127.0.0.1:5193/'
const previewUrl = 'http://127.0.0.1:4193/'

test('Inicio, edición y sincronización entre móvil y escritorio', async ({ browser }) => {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    const email = await signIn(desktop, mainUrl)
    expect(email).toBeTruthy()
    expect(await signIn(mobile, previewUrl, email!)).toBe(email)
    for (const [name, kind] of [
      ['Caja azul', 'collection'],
      ['Mazo de prueba', 'official'],
    ]) {
      await desktop.click('#new')
      await desktop.fill('#title', name)
      await desktop.selectOption('#kind', kind)
      await saveDialog(desktop)
      await expect(mobile.locator('.tile').filter({ hasText: name })).toBeVisible()
    }
    await desktop.click('#new')
    await desktop.fill('#title', ' CAJA AZUL ')
    const alert = desktop.waitForEvent('dialog')
    const send = desktop.click('#modal .primary')
    const duplicate = await alert
    expect(duplicate.message()).toContain('único')
    await duplicate.accept()
    await send
    await desktop.click('#cancel')
    await expect(desktop.locator('.tile')).toHaveCount(2)
    await openGroup(desktop, 'Caja azul')
    await desktop.click('#back')
    await expect(desktop.locator('#collectionTitle')).toBeVisible()
    await desktop.reload()
    await openGroup(desktop, 'Caja azul')
    await openGroup(mobile, 'Caja azul')
    await desktop.click('#here')
    await desktop.fill('#code', 'MEG')
    await expect(desktop.locator('#suggestions button').first()).toContainText('MEG')
    await desktop.click('#suggestions button >> nth=0')
    // Fichas locales de dos fases para comprobar la consulta automática y la forzada.
    let marketPrice = 1
    let stage = 'Basic'
    await desktop.route('https://api.tcgdex.net/**', (route) =>
      route.fulfill({
        json: route.request().url().includes('/sets?')
          ? [{ id: 'test', cardCount: { official: 132 } }]
          : {
              id: 'test-076',
              category: 'Pokemon',
              stage,
              legal: { standard: true },
              localId: '076',
              name: 'Riolu',
              set: { name: 'Prueba', cardCount: { official: 132 } },
              image: 'https://assets.tcgdex.net/test/076',
              pricing: { tcgplayer: { unit: 'USD', normal: { marketPrice } } },
            },
      }),
    )
    await desktop.route('https://assets.tcgdex.net/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="42"><rect width="30" height="42" fill="green"/></svg>',
      }),
    )
    await desktop.fill('#number', '076132')
    await expect(desktop.locator('#number')).toHaveValue('076/132')
    await desktop.fill('#number', '076')
    await expect(desktop.locator('#name')).toHaveValue('Riolu')
    await expect(desktop.locator('#lookup img')).toBeVisible()
    await desktop.fill('#qty', '3')
    const initialPrice = '≈ $19.21 MXN por copia'
    await expect(desktop.locator('#lookup .unitPrice')).toContainText(
      initialPrice + ' · TCGplayer 1 USD',
    )
    await desktop.fill('#qty', '0')
    await desktop.click('#submit')
    await expect(desktop.locator('#qty:invalid')).toHaveCount(1)
    await desktop.fill('#qty', '3')
    await desktop.click('#submit')
    await expect(mobile.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('3')
    await desktop.click('#return')
    await expect(desktop.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('3')
    await desktop.click('.openCard')
    await expect(desktop.locator('#viewer img')).toBeVisible()
    await expect(desktop.locator('#viewerPrice')).toHaveText(initialPrice)
    marketPrice = 2
    await desktop.click('#refreshPrice')
    await expect(desktop.locator('#priceResult')).toContainText('Precio actualizado')
    const updatedPrice = '≈ $38.42 MXN por copia'
    await expect(desktop.locator('#viewerPrice')).toHaveText(updatedPrice)
    await expect(desktop.locator('#priceSource')).toContainText('TCGplayer 2 USD')
    await desktop.click('#viewer button >> nth=0')
    await expect(desktop.locator('.unitPrice')).toHaveText(updatedPrice)
    await desktop.click('#here')
    await desktop.fill('#code', 'MEG')
    await desktop.fill('#number', '076')
    await expect(desktop.locator('#lookup .unitPrice')).toContainText(
      updatedPrice + ' · TCGplayer 2 USD',
    )
    await desktop.click('#return')
    await mobile.locator('.cardActions [aria-label^="Sumar una copia"]').tap()
    await expect(desktop.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('4')
    await desktop.click('.cardActions [title="Ajustar cantidad"]')
    await desktop.fill('dialog[open] [name=quantity]', '5')
    await desktop.click('dialog[open] button[type=submit]')
    await expect(mobile.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('5')
    await desktop.click('[data-move]')
    await desktop.selectOption('#target', { label: 'Mazo de prueba' })
    await desktop.fill('#amount', '2')
    await saveDialog(desktop)
    await expect(mobile.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('3')
    for (const page of [desktop, mobile]) {
      await page.click('#back')
      await expect(page.locator('#collectionTitle + b')).toHaveText('5')
      await openGroup(page, 'Mazo de prueba')
      await expect(page.locator('.cardActions [title="Ajustar cantidad"]')).toHaveText('2')
    }
    const progress = desktop.locator('#reviewProgress')
    const refresh = desktop.locator('#runReview')
    const rows = desktop.locator('#reviewRows')
    await desktop.click('#deckChecks summary')
    await desktop.click('#composition summary')
    const basics = desktop
      .locator('#composition .row')
      .filter({ hasText: 'Pokémon básicos' })
      .locator('b')
    await expect(basics).toHaveText('2')
    await expect(rows).not.toContainText('Falta al menos un Pokémon básico')
    await expect(refresh).toBeEnabled()
    stage = 'Stage1'
    await refresh.click()
    await expect(progress).toHaveText('Se actualizaron 1 fichas.')
    await expect(refresh).toBeEnabled()
    await expect(rows).toContainText('Falta al menos un Pokémon básico')
    await expect(basics).toHaveText('0')
    await expect(desktop.locator('#composition .row.total b')).toHaveText('2')
    // Retener solo esta consulta para comprobar la vista mientras la ficha está pendiente.
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    await desktop.route(
      'https://api.tcgdex.net/**',
      async (route) => {
        await pending
        await route.fulfill({ status: 503, json: {} })
      },
      { times: 1 },
    )
    try {
      await refresh.click()
      await expect(refresh).toBeDisabled()
      await expect(progress).toContainText('0/1')
      await expect(rows).toHaveAttribute('aria-busy', 'true')
      await expect(basics).toHaveText('0')
    } finally {
      release()
    }
    await expect(progress).toContainText('Sin actualizar: 1 de 1')
    await expect(rows).toContainText('Falta al menos un Pokémon básico')
    await expect(basics).toHaveText('0')
    await expect(rows).toHaveAttribute('aria-busy', 'false')
    await expect(refresh).toBeEnabled()
    stage = 'Basic'
    await refresh.click()
    await expect(progress).toHaveText('Se actualizaron 1 fichas.')
    await expect(basics).toHaveText('2')
    await expect(rows).not.toContainText('Falta al menos un Pokémon básico')
    await desktop.click('#composition summary')
    await desktop.click('#addEnergy')
    await desktop.fill('dialog[open] input[type=number] >> nth=0', '20')
    await desktop.fill('dialog[open] input[type=number] >> nth=2', '38')
    await desktop.getByRole('button', { name: 'Cancelar', exact: true }).click()
    await expect(desktop.locator('.groupTitle .deckSize')).toContainText('2/60')
    await desktop.click('#addEnergy')
    await expect(desktop.locator('dialog[open] input[type=number] >> nth=0')).toHaveValue('0')
    await desktop.fill('dialog[open] input[type=number] >> nth=0', '20')
    await desktop.fill('dialog[open] input[type=number] >> nth=2', '38')
    await desktop.click('dialog[open] button[type=submit]')
    await expect(mobile.locator('.groupTitle .deckSize.done')).toContainText('60/60')
    await mobile.reload()
    await openGroup(mobile, 'Mazo de prueba')
    await expect(mobile.locator('[aria-label^="Ajustar energía Planta"]')).toContainText('20')
    await expect(mobile.locator('[aria-label^="Ajustar energía Agua"]')).toContainText('38')
    await mobile.click('#back')
    await mobile.click('#general')
    await expect(mobile.locator('#list .qty')).toHaveText('5')
    await expect(mobile.locator('[data-group]')).toHaveCount(2)
    await expect(mobile.locator('#list')).toContainText('Caja azul 3')
    await expect(mobile.locator('#list')).toContainText('Mazo de prueba 2')
    await mobile.fill('#find', 'inexistente')
    await expect(mobile.locator('#list')).toHaveText('Sin coincidencias')
    await mobile.fill('#find', 'Caja azul')
    await mobile.click('.openCard')
    await expect(mobile.locator('#viewer')).toBeVisible()
    await expect(mobile.locator('#viewer p')).toContainText('No se pudo')
    await mobile.click('#refreshPrice')
    await expect(mobile.locator('#priceResult')).toContainText(/No se pudo|Sin conexión/)
    await mobile.locator('#viewer [data-group]').first().click()
    await expect(mobile.locator('.groupTitle')).toBeVisible()
    await desktop.click('#back')
    await expect(desktop.locator('#collectionTitle')).toBeVisible()
    await desktop.click('#general')
    await desktop.check('#list .pick')
    await desktop.click('#moveBatch')
    await desktop.click('#allCopies')
    await desktop.locator('#batchRows input:enabled').fill('900')
    await expect(desktop.locator('#batchRows input:enabled:invalid')).toHaveCount(1)
    await desktop.click('#cancel')
    await expect(desktop.locator('#list .qty')).toHaveText('5')
    await desktop.click('#moveBatch')
    await desktop.selectOption('#target', { label: 'Caja azul' })
    await desktop.click('#allCopies')
    await saveDialog(desktop)
    await expect(desktop.locator('[data-group]')).toHaveCount(1)
    await expect(desktop.locator('#list .qty')).toHaveText('5')
  } finally {
    await Promise.all([desktop.close(), mobile.close()])
  }
})

test('Duplicados, traslado al eliminar, valoración compartida y segunda cuenta', async ({
  browser,
}) => {
  const first = await browser.newPage()
  const second = await browser.newPage()
  const other = await browser.newPage()
  try {
    const email = await signIn(first, mainUrl)
    expect(email).toBeTruthy()
    expect(await signIn(second, previewUrl, email!)).toBe(email)
    for (const name of ['Carpeta', 'Estante']) {
      await first.click('#new')
      await first.fill('#title', name)
      await saveDialog(first)
      await expect(second.locator('.tile').filter({ hasText: name })).toBeVisible()
    }
    await openGroup(first, 'Carpeta')
    await openGroup(second, 'Carpeta')
    const quantity = '.cardActions [title="Ajustar cantidad"]'
    const add = async (page: Page, number: string) => {
      await page.click('#here')
      await page.fill('#code', 'MEG')
      await page.fill('#number', number)
      await page.fill('#name', 'Riolu')
      await page.fill('#qty', '1')
      await page.click('#submit')
      await expect(page.locator('#number')).toHaveValue('')
      await page.click('#return')
    }
    await add(first, '076')
    await expect(second.locator(quantity)).toHaveText('1')
    await Promise.all([add(first, '076'), add(second, '76')])
    for (const page of [first, second]) {
      await expect(page.locator(quantity)).toHaveText('3')
      await expect(page.locator('#offline')).toContainText('Sincronizado')
    }
    // Inyectar el precio ya consultado sin depender de la red de TCGdex.
    const price = (amount: number) =>
      first.evaluate(
        'savePrice(state.rows[0].key,{tcgplayer:{unit:"USD",normal:{marketPrice:' +
          amount +
          '}}},true).cents',
      ) as Promise<number>
    const snapshot = () =>
      second.evaluate('store.getSnapshot().value') as Promise<{
        cents: number
        priced: number
        total: number
        rev: number
      }>
    const original = await price(1)
    await expect.poll(snapshot).toMatchObject({ cents: original * 3, priced: 3, total: 3 })
    expect(
      await second.evaluate('priceFor(store.getSnapshot().inventory.rows[0].key)'),
    ).toBeUndefined()
    await Promise.all([price(2), second.click('.cardActions [aria-label^="Sumar una copia"]')])
    const updated = await price(2)
    await expect(first.locator(quantity)).toHaveText('4')
    await expect.poll(snapshot).toMatchObject({ cents: updated * 4, priced: 4, total: 4 })
    await second.click('[data-move]')
    await second.fill('#amount', '2')
    await saveDialog(second)
    await expect(first.locator(quantity)).toHaveText('2')
    await first.click('#rename')
    await first.click('#delete')
    await expect(first.locator('#target option:checked')).toHaveText('Estante')
    await saveDialog(first)
    await expect(second.locator('.tile')).toHaveCount(1)
    await openGroup(second, 'Estante')
    await expect(second.locator(quantity)).toHaveText('4')
    await expect.poll(snapshot).toMatchObject({ cents: updated * 4, priced: 4, total: 4 })
    const otherEmail = await signIn(other, mainUrl)
    expect(otherEmail).not.toBe(email)
    await expect(other.locator('.tile')).toHaveCount(0)
    await expect(other.locator('#collectionTitle + b')).toHaveText('0')
    const owner = await first.evaluate('auth.currentUser.uid')
    const denied = await other.evaluate(
      async ({ uid, port }) => {
        const response = await fetch(
          'http://127.0.0.1:' +
            port +
            '/v1/projects/demo-pokecabinet/databases/(default)/documents/users/' +
            uid +
            '/inventory/meta',
          {
            headers: {
              Authorization: 'Bearer ' + (await window.eval('auth.currentUser.getIdToken()')),
            },
          },
        )
        return response.status
      },
      { uid: owner, port: pilot.emulators.firestore.port },
    )
    expect(denied).toBe(403)
    await second.context().setOffline(true)
    await add(second, '076')
    await expect(second.locator(quantity)).toHaveText('5')
    await expect(second.locator('#offline')).toHaveAttribute('data-state', 'waiting')
    await expect(first.locator('#collectionTitle + b')).toHaveText('4')
    await second.context().setOffline(false)
    await expect(first.locator('#collectionTitle + b')).toHaveText('5', { timeout: 15000 })
    await expect(second.locator('#offline')).toContainText('Sincronizado')
    await second.reload()
    await expect(second.locator('#collectionTitle + b')).toHaveText('5')
    await expect.poll(snapshot).toMatchObject({ cents: updated * 5, priced: 5, total: 5 })
  } finally {
    await Promise.all([first.close(), second.close(), other.close()])
  }
})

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
  const before = await revision()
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
  await upload(data)
  await page.click('#cancel')
  await expect(page.locator('.tile')).toHaveCount(1)
  await expect(page.locator('.tile')).toContainText('15 cartas')
  expect(await revision()).toBe(before)
  await upload(data)
  await saveDialog(page)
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
