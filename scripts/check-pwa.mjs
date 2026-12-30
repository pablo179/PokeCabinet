/* global URL, fetch, navigator, caches, getComputedStyle, document */
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { env } from 'node:process'
import { chromium } from '@playwright/test'
import { build } from 'vite'

// Las dos compilaciones cambian el hash del CSS y su HTML sin escribir en dist/.
async function release(revision) {
  const result = await build({
    mode: 'pilot',
    logLevel: 'error',
    build: { write: false },
    plugins: [
      {
        name: 'pwa-fixture',
        transform(code, id) {
          if (id.endsWith('/src/styles/application.css'))
            return code + '\n:root{--test-release:' + revision + '}'
        },
      },
    ],
  })
  return new Map(
    result.output.map((file) => [
      '/' + file.fileName,
      file.type === 'chunk' ? file.code : file.source,
    ]),
  )
}

const types = {
  js: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  svg: 'image/svg+xml',
  webmanifest: 'application/manifest+json',
  webp: 'image/webp',
  png: 'image/png',
  ico: 'image/x-icon',
}
const image = 'https://assets.tcgdex.net/test/1/low.webp'
const lookup = 'https://api.tcgdex.net/v2/es-mx/sets?abbreviation.official=eq%3ATEST'
const detail = 'https://api.tcgdex.net/v2/es-mx/sets/test/001'

async function snapshot(page) {
  return page.evaluate(async () => {
    const scope = (await navigator.serviceWorker.ready).scope
    const prefix = 'cartadex:' + scope + ':'
    const app = (await caches.keys()).filter((key) => key.startsWith(prefix + 'app:'))
    const files = await Promise.all(
      app.map(async (key) =>
        (await (await caches.open(key)).keys())
          .map((request) => new URL(request.url).pathname)
          .sort(),
      ),
    )
    return { app, files }
  })
}
async function update(page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const state = new Promise((resolve) =>
      registration.addEventListener(
        'updatefound',
        () => {
          const worker = registration.installing
          worker.addEventListener('statechange', () => {
            if (['installed', 'redundant'].includes(worker.state)) resolve(worker.state)
          })
        },
        { once: true },
      ),
    )
    await registration.update()
    return state
  })
}

test(
  'Instalación completa, dos fallos de actualización y recuperación sin perder TCGdex',
  { timeout: 60000 },
  async (t) => {
    const initial = await release('first')
    const next = await release('second')
    const css = [...next.keys()].find((path) => path.endsWith('.css'))
    assert(css && !initial.has(css))
    const files = (build) => [...build.keys()].filter((name) => name !== '/sw.js').sort()
    let deployed = initial
    let failure = ''
    const http = createServer((req, res) => {
      const path = new URL(req.url, 'http://localhost').pathname
      const key = path === '/' ? '/index.html' : path
      const content = deployed.get(key)
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', types[key.split('.').pop()] || 'application/octet-stream')
      if (content === undefined || (failure === 'missing' && key === css)) {
        res.writeHead(404).end()
        return
      }
      res.end(failure === 'corrupt' && key === css ? 'html {color:red}' : content)
    })
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve))
    t.after(() => http.close())
    const origin = 'http://127.0.0.1:' + http.address().port + '/'
    const browser = await chromium.launch({ channel: env.PILOT_BROWSER || undefined })
    t.after(() => browser.close())
    const context = await browser.newContext()
    let connected = true
    let amount = 1
    const requests = []
    const respond = (route) => {
      const url = route.request().url()
      if (url.startsWith(origin)) return route.continue()
      if (!connected) return route.abort()
      if (url === image || url === lookup || url === detail) {
        requests.push(url)
        const headers = { 'Access-Control-Allow-Origin': '*' }
        return url === image
          ? route.fulfill({
              headers,
              contentType: 'image/webp',
              body: initial.get('/poke-assets/banner-cards-480.webp'),
            })
          : route.fulfill({ headers, json: { amount } })
      }
      return route.abort()
    }
    await context.route('**/*', respond)
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    await page.goto(origin)
    await page.locator('#signin').waitFor()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const old = await snapshot(page)
    assert.equal(old.app.length, 1)
    assert.deepEqual(old.files, [files(initial)])
    const expansion = () =>
      page.evaluate((url) => fetch(url, { credentials: 'omit' }).then((res) => res.json()), lookup)
    assert.deepEqual(await expansion(), { amount: 1 })
    await page.evaluate(async (url) => {
      const response = await fetch(url, { credentials: 'omit' })
      if (!response.ok) throw Error('No se recibió la carta de prueba')
      const { scope } = await navigator.serviceWorker.ready
      if (await caches.match(url)) throw Error('Se almacenó la carta individual')
      const old = await caches.open('cartadex:' + scope + ':catalog')
      await old.put(url, response)
    }, detail)
    // Playwright desactiva la caché HTTP mientras hay rutas simuladas y envía cache:reload.
    await context.unrouteAll()
    await context.setOffline(true)
    assert.deepEqual(await expansion(), { amount: 1 })
    await context.route('**/*', respond)
    await context.setOffline(false)
    amount = 2
    assert.deepEqual(
      await page.evaluate(
        (url) => fetch(url, { cache: 'reload', credentials: 'omit' }).then((res) => res.json()),
        lookup,
      ),
      { amount: 2 },
    )
    const bytes = await page.evaluate(
      (url) =>
        fetch(url)
          .then((r) => r.arrayBuffer())
          .then((b) => b.byteLength),
      image,
    )
    assert.equal(bytes, initial.get('/poke-assets/banner-cards-480.webp').length)
    assert.deepEqual(requests, [lookup, detail, lookup, image])
    deployed = next
    for (const problem of ['missing', 'corrupt']) {
      failure = problem
      assert.equal(await update(page), 'redundant', problem)
      assert.deepEqual(await snapshot(page), old)
      connected = false
      await context.setOffline(true)
      await page.reload()
      await page.locator('#signin').waitFor()
      assert.equal(
        await page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--test-release').trim(),
        ),
        'first',
      )
      await context.setOffline(false)
      connected = true
    }
    failure = ''
    assert.equal(await update(page), 'installed')
    await page.close()
    const fresh = await context.newPage()
    await fresh.goto(origin)
    await fresh.locator('#signin').waitFor()
    await fresh.waitForFunction(async () => {
      const reg = await navigator.serviceWorker.ready
      return !reg.waiting && reg.active?.state === 'activated'
    })
    assert.equal(await fresh.evaluate(async (url) => !!(await caches.match(url)), detail), false)
    const current = await snapshot(fresh)
    assert.deepEqual(current.files, [files(next)])
    assert.notDeepEqual(current.app, old.app)
    await context.setOffline(true)
    await context.unrouteAll()
    await fresh.goto(origin + '?offline=1')
    await fresh.locator('#signin').waitFor()
    assert.equal(
      await fresh.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--test-release').trim(),
      ),
      'second',
    )
    assert.deepEqual(
      await fresh.evaluate(
        (url) => fetch(url, { credentials: 'omit' }).then((r) => r.json()),
        lookup,
      ),
      { amount: 2 },
    )
    assert.equal(
      await fresh.evaluate(
        (url) =>
          fetch(url)
            .then((r) => r.arrayBuffer())
            .then((b) => b.byteLength),
        image.replace('/low.webp', '/high.webp'),
      ),
      bytes,
    )
  },
)
