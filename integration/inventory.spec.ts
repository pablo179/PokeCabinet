import pilot from '../firebase.pilot.json' with { type: 'json' }
import { test, expect, type Page } from '@playwright/test'

const mainUrl = 'http://127.0.0.1:5193/'
const previewUrl = 'http://127.0.0.1:4193/'

async function signIn(page: Page, url: string, email?: string) {
  await page.route('https://*.tcgdex.net/**', (route) => route.abort())
  await page.goto(url)
  await expect(page.locator('#signin')).toBeVisible()
  const popup = page.waitForEvent('popup')
  await page.click('#signin')
  const auth = await popup
  await auth.setViewportSize({ width: 1000, height: 900 })
  await auth.waitForURL((url) => url.origin === 'http://127.0.0.1:' + pilot.emulators.auth.port)
  if (email) {
    await auth.getByText(email, { exact: true }).first().click()
  } else {
    await auth
      .getByText(/Add new account/i)
      .first()
      .click()
    await auth.getByText(/Auto-generate/).evaluate((el) => {
      if (!(el instanceof HTMLElement)) throw new Error('Control de autenticación inválido')
      el.click()
    })
    await auth
      .getByText(/Sign in with Google/i)
      .last()
      .click()
  }
  await expect(page.locator('#collectionTitle')).toHaveText('Mi colección')
  await expect(page.locator('#offline')).toHaveText(/Sincronizado/)
  return page.locator('#account').textContent()
}

async function openGroup(page: Page, name: string) {
  await page.locator('.tile').filter({ hasText: name }).click()
  await expect(page.locator('.groupTitle h1')).toHaveText(name)
}

async function saveDialog(page: Page) {
  await page.locator('#modal .primary').click()
  await expect(page.locator('#modal')).toBeHidden()
}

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
    await openGroup(desktop, 'Caja azul')
    await desktop.click('#back')
    await expect(desktop.locator('#collectionTitle')).toBeVisible()
    await desktop.reload()
    await openGroup(desktop, 'Caja azul')
    await openGroup(mobile, 'Caja azul')
    await desktop.click('#here')
    await desktop.fill('#code', 'MEG')
    await desktop.fill('#number', '076')
    await desktop.fill('#name', 'Riolu')
    await desktop.fill('#qty', '3')
    await desktop.click('#submit')
    await expect(mobile.locator('.cardActions .qty')).toHaveText('3')
    await desktop.click('#return')
    await mobile.locator('[data-step="1"]').tap()
    await expect(desktop.locator('.cardActions .qty')).toHaveText('4')
    await desktop.click('.cardActions .qty')
    await desktop.fill('#amount', '5')
    await saveDialog(desktop)
    await expect(mobile.locator('.cardActions .qty')).toHaveText('5')
    await desktop.click('[data-move]')
    await desktop.selectOption('#target', { label: 'Mazo de prueba' })
    await desktop.fill('#amount', '2')
    await saveDialog(desktop)
    await expect(mobile.locator('.cardActions .qty')).toHaveText('3')
    for (const page of [desktop, mobile]) {
      await page.click('#back')
      await expect(page.locator('#collectionTitle + b')).toHaveText('5')
      await openGroup(page, 'Mazo de prueba')
      await expect(page.locator('.cardActions .qty')).toHaveText('2')
    }
    await desktop.click('#addEnergy')
    await desktop.fill('#energy-0', '20')
    await desktop.fill('#energy-2', '38')
    await desktop.click('#cancel')
    await expect(desktop.locator('.groupTitle .deckSize')).toContainText('2/60')
    await desktop.click('#addEnergy')
    await expect(desktop.locator('#energy-0')).toHaveValue('0')
    await desktop.fill('#energy-0', '20')
    await desktop.fill('#energy-2', '38')
    await saveDialog(desktop)
    await expect(mobile.locator('.groupTitle .deckSize.done')).toContainText('60/60')
    await mobile.reload()
    await openGroup(mobile, 'Mazo de prueba')
    await expect(mobile.locator('[data-energy="Planta"]')).toContainText('20')
    await expect(mobile.locator('[data-energy="Agua"]')).toContainText('38')
    await mobile.click('#back')
    await mobile.click('#general')
    await expect(mobile.locator('#list .qty')).toHaveText('5')
    await expect(mobile.locator('[data-group]')).toHaveCount(2)
    await expect(mobile.locator('#list')).toContainText('Caja azul 3')
    await expect(mobile.locator('#list')).toContainText('Mazo de prueba 2')
  } finally {
    await Promise.all([desktop.close(), mobile.close()])
  }
})
