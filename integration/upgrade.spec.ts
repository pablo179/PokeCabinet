import { test, expect, type Page } from '@playwright/test'
import emulatorConfig from '../firebase/firebase.emulators.json' with { type: 'json' }
import { openGroup, saveDialog, signIn } from './inventoryHelpers'
import { staging } from './upgradeServer'

test.use({ serviceWorkers: 'allow', colorScheme: 'light' })

async function add(page: Page, number: string, name: string, qty: number) {
  await page.click('#here')
  await page.fill('#code', 'MEG')
  await page.fill('#number', number)
  await page.fill('#name', name)
  await page.fill('#qty', String(qty))
  await page.click('#submit')
  await expect(page.locator('#number')).toHaveValue('')
  await page.click('#return')
}

const sync = async (page: Page) =>
  expect(page.locator('#offline')).toHaveAttribute('data-state', 'synced', { timeout: 20000 })
const prices = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      Object.entries(localStorage).filter(([key]) => key.startsWith('cartadex.price.')),
    ),
  )
const installed = (page: Page) =>
  page.evaluate(async () => {
    const { scope } = await navigator.serviceWorker.ready
    const prefix = 'cartadex:' + scope + ':'
    return (await caches.keys()).filter(
      (name) => name.startsWith(prefix) && /^(?:\d+|app:)/.test(name.slice(prefix.length)),
    )
  })

test('PWA estable → React: dos pestañas, una copia pendiente y primer arranque sin conexión', async ({
  context,
  page,
  request,
}) => {
  test.setTimeout(90000)
  const host = await staging()
  try {
    const account = await signIn(page, host.origin)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const classic = await installed(page)
    expect(classic).toHaveLength(1)
    expect(classic[0]).toMatch(/:\d+$/)
    await page.click('#themeToggle')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.click('#new')
    await page.fill('#title', 'Caja de actualización')
    await saveDialog(page)
    await openGroup(page, 'Caja de actualización')
    await add(page, '076', 'Riolu', 2)
    await sync(page)
    await add(page, '077', 'Lucario', 1)
    // La PWA estable limpia el formulario antes de recibir la instantánea de Firestore.
    // El estado de conexión aún puede ser el de la escritura anterior.
    await expect
      .poll(() => page.evaluate('state.rows.map(r => [r.number, r.qty]).sort()'))
      .toEqual([
        ['076', 2],
        ['077', 1],
      ])
    await sync(page)
    // Dos precios de referencia en monedas distintas mediante la función de la PWA estable.
    await page.evaluate(
      `for(const r of state.rows)savePrice(r.key,r.number==='076'?{tcgplayer:{unit:'USD',normal:{marketPrice:2}}}:{cardmarket:{unit:'EUR',avg:3}},true)`,
    )
    await page.evaluate(() => localStorage.setItem('cartadex.rules.v1.old', '{"id":"old"}'))
    const stored = await prices(page)
    expect(Object.keys(stored)).toHaveLength(2)
    expect(
      Object.values(stored)
        .map((value) => JSON.parse(value).unit)
        .sort(),
    ).toEqual(['EUR', 'USD'])
    const [uid, token] = (await page.evaluate(
      'Promise.all([auth.currentUser.uid,auth.currentUser.getIdToken()])',
    )) as [string, string]
    const remote = async () => {
      const res = await request.get(
        'http://127.0.0.1:' +
          emulatorConfig.emulators.firestore.port +
          '/v1/projects/demo-pokecabinet/databases/(default)/documents/users/' +
          uid +
          '/inventory',
        { headers: { Authorization: 'Bearer ' + token } },
      )
      expect(res.ok()).toBeTruthy()
      const { documents } = await res.json()
      const counts: Record<string, number> = {}
      let rev = 0
      for (const { fields } of documents) {
        if (fields.rev) rev = Number(fields.rev.integerValue)
        else counts[fields.number.stringValue] = Number(fields.qty.integerValue)
      }
      return { rev, counts, docs: documents.length }
    }
    const before = await remote()
    expect(before.counts).toEqual({ '076': 2, '077': 1 })
    const tab = await context.newPage()
    await tab.goto(host.origin)
    await sync(tab)
    await expect(tab.locator('#account')).toHaveText(account!)
    await openGroup(tab, 'Caja de actualización')
    await expect(tab.locator('#list .unitPrice')).toHaveCount(2)
    // Firestore queda sin transporte en ambas pestañas; el origen aún puede entregar sw.js.
    for (const client of [page, tab]) await client.evaluate('FB.disableNetwork(db)')
    await context.setOffline(true)
    await add(tab, '076', 'Riolu', 1)
    for (const client of [page, tab]) {
      await expect
        .poll(() => client.evaluate('pending && state.rows.find(r=>r.number==="076").qty'))
        .toBe(3)
      await expect(client.locator('#offline')).toContainText('pendientes')
    }
    expect(await remote()).toEqual(before)
    host.upgrade()
    await context.setOffline(false)
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      await reg.update()
    })
    // La nueva caché puede existir durante la instalación; esperamos a que termine el lote.
    const waiting = () =>
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready
        return (
          reg.active === navigator.serviceWorker.controller && reg.waiting?.state === 'installed'
        )
      })
    await expect.poll(waiting, { timeout: 15000 }).toBe(true)
    await expect.poll(() => installed(page).then((keys) => keys.length)).toBe(2)
    await context.setOffline(true)
    host.offline()
    await tab.close()
    await expect
      .poll(() => page.evaluate('pending && state.rows.find(r=>r.number==="076").qty'))
      .toBe(3)
    expect(await waiting()).toBe(true)
    await page.close()
    expect(await remote()).toEqual(before)
    // Se conservan las bases de datos y el almacenamiento del perfil. El servidor
    // tampoco puede entregar una página si Chrome intenta salir a la red.
    const first = await context.newPage()
    await first.goto(host.origin)
    await expect(first.locator('#collectionTitle')).toBeVisible({ timeout: 15000 })
    await expect.poll(() => installed(first)).toHaveLength(1)
    expect((await installed(first))[0]).toContain(':app:')
    expect(await first.evaluate(() => navigator.onLine)).toBe(false)
    await expect(first.locator('#account')).toHaveText(account!)
    await expect(first.locator('#offline')).toContainText('pendientes')
    await expect(first.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(first.locator('#collectionTitle + b')).toHaveText('4')
    expect(await prices(first)).toEqual({})
    expect(await first.evaluate(() => localStorage.getItem('cartadex.rules.v1.old'))).toBeNull()
    const local = () =>
      first.evaluate(
        'store.getSnapshot().inventory.rows.map(r=>[r.number,r.qty,priceFor(r.key) ?? null]).sort()',
      )
    const expected = [
      ['076', 3, null],
      ['077', 1, null],
    ]
    expect(await local()).toEqual(expected)
    await openGroup(first, 'Caja de actualización')
    await expect(first.getByRole('button', { name: 'Ajustar cantidad de Riolu, 3' })).toBeVisible()
    await expect(
      first.getByRole('button', { name: 'Ajustar cantidad de Lucario, 1' }),
    ).toBeVisible()
    await expect(first.locator('#list .unitPrice')).toHaveText([
      'Sin precio de referencia',
      'Sin precio de referencia',
    ])
    expect(await remote()).toEqual(before)
    host.online()
    await context.setOffline(false)
    await sync(first)
    const final = { rev: before.rev + 1, counts: { '076': 3, '077': 1 }, docs: 3 }
    await expect.poll(remote).toEqual(final)
    await first.reload()
    await sync(first)
    await expect(first.locator('#collectionTitle + b')).toHaveText('4')
    await expect(first.locator('html')).toHaveAttribute('data-theme', 'dark')
    expect(await local()).toEqual(expected)
    expect(await remote()).toEqual(final)
  } finally {
    await host.close()
  }
})
