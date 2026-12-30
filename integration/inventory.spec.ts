import { signIn, openGroup, saveDialog } from './inventoryHelpers'
import emulatorConfig from '../firebase/firebase.emulators.json' with { type: 'json' }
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
    // Precios locales para comprobar la consulta automática y la forzada.
    let marketPrice = 1
    await desktop.route('https://api.tcgdex.net/**', (route) =>
      route.fulfill({
        json: route.request().url().includes('/sets?')
          ? [{ id: 'test', cardCount: { official: 132 } }]
          : {
              id: 'test-076',
              category: 'Pokemon',
              stage: 'Basic',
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
    await desktop.fill('#name', 'Mi edición manual')
    await expect(desktop.locator('#lookup .unitPrice')).toContainText(
      updatedPrice + ' · TCGplayer 2 USD',
    )
    const warning = desktop.locator('#warning')
    await expect(warning).toContainText('3 → 4')
    await expect(desktop.locator('#name')).toHaveValue('Mi edición manual')
    await expect(desktop.locator('#name')).toBeFocused()
    await mobile.locator('.cardActions [aria-label^="Sumar una copia"]').tap()
    await expect(warning).toContainText('4 → 5')
    await expect(desktop.locator('#name')).toHaveValue('Mi edición manual')
    await expect(desktop.locator('#number')).toHaveValue('076')
    await expect(desktop.locator('#name')).toBeFocused()
    await desktop.click('#return')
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
    await mobile.selectOption('#order', '-modified')
    await expect(mobile.locator('#matches')).toHaveText('5 cartas de 5')
    const card = mobile.locator('#list .openCard')
    await card.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true })
    await expect(mobile.locator('#picked')).toContainText('1 selec.')
    await card.dispatchEvent('pointerup', { pointerType: 'touch', isPrimary: true })
    await card.dispatchEvent('click')
    await expect(mobile.locator('#viewer')).not.toBeVisible()
    await expect(mobile.locator('#batch')).toBeVisible()
    await mobile.click('#clearBatch')
    await mobile.click('.openCard')
    await expect(mobile.locator('#viewer')).toBeVisible()
    await expect(mobile.locator('#viewer p')).toContainText('No se pudo')
    await mobile.click('#refreshPrice')
    await expect(mobile.locator('#priceResult')).toContainText(/No se pudo|Sin conexión/)
    await mobile.locator('#viewer [data-group]').first().click()
    await expect(mobile.locator('#list .openCard')).toBeFocused()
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
    await expect(desktop.locator('#batch')).toBeHidden()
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
        'savePrice(store.getSnapshot().inventory.rows[0].key,{tcgplayer:{unit:"USD",normal:{marketPrice:' +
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
    expect(
      await first.evaluate(() =>
        Object.keys(localStorage).filter((key) => key.startsWith('cartadex.price.')),
      ),
    ).toEqual([])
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
      { uid: owner, port: emulatorConfig.emulators.firestore.port },
    )
    expect(denied).toBe(403)
    await second.context().setOffline(true)
    await add(second, '076')
    await expect(second.locator(quantity)).toHaveText('5')
    await expect(second.locator('#offline')).toHaveAttribute('data-state', 'waiting')
    await second.click('#profile summary')
    const warning = second.waitForEvent('dialog', { timeout: 5000 })
    const logout = second.click('#logout')
    const blocked = await warning
    const reason = blocked.message()
    await blocked.accept()
    await logout
    expect(reason).toBe('Espera a que se sincronicen los cambios antes de cerrar sesión.')
    await expect(second.locator('#account')).toHaveText(email!)
    await second.click('#profile summary')
    await expect(first.locator('#collectionTitle + b')).toHaveText('4')
    await second.context().setOffline(false)
    await expect(first.locator('#collectionTitle + b')).toHaveText('5', { timeout: 15000 })
    await expect(second.locator('#offline')).toContainText('Sincronizado')
    await second.reload()
    await expect(second.locator('#collectionTitle + b')).toHaveText('5')
    await expect.poll(snapshot).toMatchObject({ cents: updated * 5, priced: 5, total: 5 })
    await first.reload()
    await expect(first.locator('#collectionTitle + b')).toHaveText('5')
    expect(
      await first.evaluate('priceFor(store.getSnapshot().inventory.rows[0].key)'),
    ).toBeUndefined()
    await expect
      .poll(() => first.evaluate('store.getSnapshot().value'))
      .toMatchObject({ cents: updated * 5, priced: 5, total: 5 })
  } finally {
    await Promise.all([first.close(), second.close(), other.close()])
  }
})
