/* global fetch, URL, Buffer */
import { createServer, preview } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

for (const production of [false, true]) {
  const server = production
    ? await preview({ preview: { port: 4193 } })
    : await createServer({ server: { port: 5193 } })
  try {
    if (!production) await server.listen()
    const url = server.resolvedUrls.local[0]
    const html = await (await fetch(url)).text()
    assert(html.includes('Mi colección'))
    assert(html.includes('Mis grupos'))
    assert(!html.includes('coucat-c1433'))
    assert(html.includes('FB.connectAuthEmulator('))
    assert(html.includes('FB.connectFirestoreEmulator('))
    assert(!html.includes('serviceWorker.register'))
    assert((await fetch(url + 'local-sdk.js')).ok)
    assert(!html.includes('firebase.js'))
    if (production) {
      const entry = html.match(/src="(\/assets\/[^"]+.js)"/)
      assert(entry)
      assert(
        (await (await fetch(new URL(entry[1], url))).text()).includes('serviceWorker.register'),
      )
    }
    const mark = await fetch(url + 'poke-assets/mark.svg')
    assert.deepEqual(
      Buffer.from(await mark.arrayBuffer()),
      readFileSync('public/poke-assets/mark.svg'),
    )
    if (production) {
      assert((await fetch(url + 'sw.js')).headers.get('content-type').includes('javascript'))
    } else {
      for (const path of ['public/index.html', 'public/firebase.js', 'sw.js']) {
        assert.equal((await fetch(url + path)).status, 404)
      }
    }
  } finally {
    await server.close()
  }
}
