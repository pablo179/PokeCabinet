/* global fetch, URL, Buffer */
import { build, createServer, preview } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

await build({ mode: 'pilot', logLevel: 'error' })
for (const compiled of [false, true]) {
  const server = compiled
    ? await preview({ mode: 'pilot', preview: { port: 4193 } })
    : await createServer({ server: { port: 5193 } })
  try {
    if (!compiled) await server.listen()
    const url = server.resolvedUrls.local[0]
    const html = await (await fetch(url)).text()
    assert.equal(html.includes('/@vite/client'), !compiled)
    for (const path of ['/', '/index.html']) {
      const direct = await fetch(new URL(path, url))
      assert.equal(direct.status, 200)
      assert.equal(await direct.text(), html)
    }
    assert(html.includes('./theme.js') && html.includes('id="app"'))
    assert(
      !html.includes('FB.') && !html.includes('local-sdk.js') && !html.includes('deck-review.js'),
    )
    assert.equal(html.includes('rel="manifest"'), compiled)
    if (compiled) {
      assert(html.includes('type="module"'))
      assert(!html.includes('firebase.js'))
      const modules = await Promise.all(
        Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g), async ([, file]) => {
          const res = await fetch(new URL(file, url))
          assert(res.ok)
          return res.text()
        }),
      )
      const code = modules.join('\n')
      assert(code.includes('demo-pokecabinet'))
      assert(!code.includes('coucat-c1433'))
      assert(code.includes('serviceWorker.register'))
      assert(code.includes('cartadex.rules.v1.'))
      assert((await fetch(url + 'sw.js')).headers.get('content-type').includes('javascript'))
    } else {
      assert(html.includes('src="/main.ts"'))
      assert(!html.includes('type="application/javascript"'))
      const entry = await fetch(new URL('/main.ts', url))
      assert(entry.ok && entry.headers.get('content-type').includes('javascript'))
      const actions = await (await fetch(new URL('/startApplication.ts', url))).text()
      assert(
        actions.includes('/backends/emulators.ts') && actions.includes('/services/deckReview.js'),
      )
      const adapter = await (await fetch(new URL('/backends/emulators.ts', url))).text()
      assert(adapter.includes('demo-pokecabinet') && !adapter.includes('coucat-c1433'))
      assert(
        adapter.includes('connectAuthEmulator') && adapter.includes('connectFirestoreEmulator'),
      )
      for (const path of ['backends/production.ts', 'backends/demo.ts'])
        assert.equal((await fetch(new URL(path, url))).status, 403)
    }
    const mark = await fetch(url + 'poke-assets/mark.svg')
    assert.deepEqual(
      Buffer.from(await mark.arrayBuffer()),
      readFileSync('public/poke-assets/mark.svg'),
    )
    if (!compiled) {
      for (const path of ['public/index.html', 'public/firebase.js', 'sw.js']) {
        assert.equal((await fetch(url + path)).status, 404)
      }
    }
  } finally {
    if (!compiled) await server.waitForRequestsIdle()
    await server.close()
  }
}
