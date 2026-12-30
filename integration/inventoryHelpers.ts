import emulatorConfig from '../firebase/firebase.emulators.json' with { type: 'json' }
import { expect, type Page } from '@playwright/test'

export async function signIn(page: Page, url: string, email?: string) {
  await page.route('https://*.tcgdex.net/**', (route) =>
    route.fulfill({
      status: 404,
      headers: { 'access-control-allow-origin': '*' },
      json: { error: 'Sin ficha de prueba' },
    }),
  )
  await page.goto(url)
  return chooseAccount(page, email)
}
export async function chooseAccount(page: Page, email?: string) {
  await expect(page.locator('#signin')).toBeVisible()
  const popup = page.waitForEvent('popup')
  await page.click('#signin')
  const auth = await popup
  await auth.setViewportSize({ width: 1000, height: 900 })
  await auth.waitForURL(
    (url) => url.origin === 'http://127.0.0.1:' + emulatorConfig.emulators.auth.port,
  )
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

export async function openGroup(page: Page, name: string) {
  await page.locator('.tile').filter({ hasText: name }).click()
  await expect(page.locator('.groupTitle h1')).toHaveText(name)
}

export async function saveDialog(page: Page) {
  await page.locator('#modal .primary').click()
  await expect(page.locator('#modal')).toBeHidden()
}
