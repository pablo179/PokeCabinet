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
    if (compiled) {
      assert(!html.includes('local-sdk.js'))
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
      assert((await fetch(url + 'sw.js')).headers.get('content-type').includes('javascript'))
    } else {
      assert(html.includes('FB.views.home('))
      assert(html.includes('FB.views.groupPage('))
      assert(!html.includes('coucat-c1433'))
      assert(html.includes('FB.connectAuthEmulator('))
      assert(html.includes('FB.connectFirestoreEmulator('))
      assert(!html.includes('serviceWorker.register'))
      const sdk = await fetch(url + 'local-sdk.js')
      assert(sdk.ok)
      const content = await sdk.text()
      assert(content.includes('Mi colección') && content.includes('Mis grupos'))
      assert(!html.includes('firebase.js'))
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
    await server.close()
  }
}
