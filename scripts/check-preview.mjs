/* global console, fetch, URL, navigator, document, Image, caches, innerWidth */
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { env, argv } from 'node:process'
import { readFileSync, readdirSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'

const { hosting, emulators } = JSON.parse(readFileSync('firebase/firebase.preview.json', 'utf8'))
export async function checkPreview(origin) {
  const url = new URL(origin)
  assert(
    url.hostname === '127.0.0.1' ||
      (url.protocol === 'https:' &&
        url.hostname.includes('--') &&
        url.hostname.endsWith('.web.app')),
    'Usa el emulador o la URL de un canal temporal',
  )
  assert.equal(hosting.public, 'dist-preview')
  // Hosting puede devolver 404 durante los primeros segundos de un canal nuevo.
  const remote = url.protocol === 'https:'
  let response = await fetch(url, { redirect: 'error', cache: 'no-store' })
  for (const ms of [1000, 2000, 4000, 8000, 12000]) {
    if (!remote || response.status !== 404) break
    await response.body?.cancel()
    await delay(ms)
    response = await fetch(url, { redirect: 'error', cache: 'no-store' })
  }
  assert.equal(response.status, 200)
  const html = await response.text()
  assert(
    html.includes('content="browser-only"') && html.includes('name="preview-data"'),
    'Falta la identificación de la demo',
  )
  if (remote || response.headers.has('x-robots-tag')) {
    assert(response.headers.get('x-robots-tag')?.includes('noindex'))
    assert(response.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"))
  } else console.log('Emulador local: los encabezados remotos deberán comprobarse en el canal.')
  const files = readdirSync(hosting.public, { recursive: true, withFileTypes: true }).filter(
    (file) => file.isFile(),
  )
  for (const file of files) {
    const resource = file.parentPath + '/' + file.name
    const path = resource.replaceAll('\\', '/').slice(hosting.public.length + 1)
    const copy = await fetch(new URL(path, url), { redirect: 'error', cache: 'no-store' })
    assert.equal(copy.status, 200, path)
    assert.deepEqual(
      new Uint8Array(await copy.arrayBuffer()),
      new Uint8Array(readFileSync(resource)),
      'Cambió el contenido de ' + path,
    )
  }
  const browser = await chromium.launch({ channel: env.PILOT_BROWSER || undefined })
  try {
    const errors = []
    async function visit(mobile) {
      const context = await browser.newContext({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
        hasTouch: mobile,
      })
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('request', (req) => {
        const u = new URL(req.url())
        if (!['http:', 'https:'].includes(u.protocol)) return
        if (
          u.origin !== url.origin &&
          !['assets.tcgdex.net', 'api.tcgdex.net'].includes(u.hostname)
        )
          errors.push(u.hostname)
        if (u.pathname.includes('/__/auth/') || u.pathname.includes('/__/firebase/'))
          errors.push(u.pathname)
      })
      await page.goto(url.href)
      // El DOM normaliza las comillas de los atributos generados por Vite.
      const policy = page.locator('meta[http-equiv="Content-Security-Policy"]')
      await expect(policy).toHaveAttribute('content', /(?:^|; )frame-src 'none'(?:;|$)/)
      await expect(policy).toHaveAttribute('content', /(?:^|; )script-src 'self'(?:;|$)/)

      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
        timeout: 14000,
      })
      await expect(page.locator('#signin')).toHaveText('Abrir inventario de prueba')
      await expect(page.locator('#collectionTitle')).toHaveCount(0)
      await expect(page.locator('meta[name=preview-data]')).toHaveAttribute(
        'content',
        'browser-only',
      )
      await page.click('#signin')
      await expect(page.locator('#offline')).toContainText('Datos locales')
      await expect(page.locator('#collectionTitle + b')).toHaveText('4')
      await expect(page.locator('.tile')).toHaveCount(2)
      await expect(page.locator('.groupIcon')).toHaveCount(2)
      const offline = await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready
        const links = [...document.images]
        await Promise.all(links.map((img) => img.decode()))
        const manifest = await (
          await fetch(document.querySelector('link[rel="manifest"]').href)
        ).json()
        for (const icon of manifest.icons) {
          const img = new Image()
          img.src = icon.src
          await img.decode()
          if (img.naturalWidth + 'x' + img.naturalHeight !== icon.sizes) throw Error(icon.src)
        }
        const name = (await caches.keys()).find((key) =>
          key.startsWith('cartadex:' + reg.scope + ':app:'),
        )
        return [
          !!document.querySelector('link[rel=stylesheet]').sheet,
          manifest.icons.length,
          (await (await caches.open(name)).keys()).length,
          document.documentElement.scrollWidth <= innerWidth,
        ]
      })
      assert.deepEqual(offline, [true, 4, files.length - 1, true])
      return page
    }
    const desktop = await visit(false)
    await desktop.locator('.tile').filter({ hasText: 'Carpeta azul' }).click()
    await desktop.locator('.cardActions [aria-label^="Sumar una copia"]').first().click()
    await expect(desktop.locator('#groupCount')).toContainText('4 cartas')
    await desktop.click('#back')
    await expect(desktop.locator('#collectionTitle + b')).toHaveText('5')
    await desktop.reload()
    await expect(desktop.locator('#collectionTitle + b')).toHaveText('5')
    const phone = await visit(true)
    await phone.click('#general')
    await expect(phone.locator('#list .qty')).toHaveCount(2)
    await phone.fill('#find', 'Riolu')
    await expect(phone.locator('#list .qty')).toHaveText('3')
    await phone.locator('[data-group]').first().click()
    await expect(phone.locator('.groupTitle')).toBeVisible()
    await phone.click('#here')
    await expect(phone.locator('#entry')).toBeVisible()
    await phone.click('#return')
    await expect(phone.locator('.groupTitle')).toBeVisible()
    await phone.click('#back')
    await phone.locator('.tile').filter({ hasText: 'Mazo de práctica' }).click()
    await expect(phone.locator('#composition')).toContainText('Total')
    await phone.click('#back')
    await phone.click('#profile summary')
    await phone.click('#logout')
    await expect(phone.locator('#signin')).toBeVisible()
    await phone.click('#signin')
    await expect(phone.locator('#collectionTitle + b')).toHaveText('4')
    await expect(desktop.locator('#collectionTitle + b')).toHaveText('5')
    assert.deepEqual(errors, [])
    console.log(
      'OK: ' +
        files.length +
        ' recursos, acceso, navegación, persistencia y aislamiento de dos perfiles independientes.',
    )
  } finally {
    await browser.close()
  }
}

if (import.meta.main)
  await checkPreview(
    argv[2] || 'http://' + emulators.hosting.host + ':' + emulators.hosting.port + '/',
  )
