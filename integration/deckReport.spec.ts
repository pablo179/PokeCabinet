import { test, expect } from '@playwright/test'

test.use({ serviceWorkers: 'block' })

test('Informe de mazo: progreso, fallo y reintento con fichas locales', async ({
  page: desktop,
}, info) => {
  const { build, preview } = await import('vite')
  const config = {
    mode: 'hosting-preview',
    logLevel: 'error' as const,
    build: { outDir: info.outputPath('demo') },
  }
  await build(config)
  const server = await preview({
    ...config,
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  })
  try {
    const url = server.resolvedUrls!.local[0]!
    const headers = { 'access-control-allow-origin': '*' }
    let stage = 'Basic'
    await desktop.route('**/*', (route) => {
      const target = new URL(route.request().url())
      if (target.origin === new URL(url).origin) return route.continue()
      if (target.hostname !== 'api.tcgdex.net') return route.abort()
      const set = { id: 'test', name: 'Prueba', cardCount: { official: 132 } }
      return route.fulfill({
        headers,
        json: target.pathname.endsWith('/sets')
          ? [set]
          : {
              id: 'test-076',
              localId: '076',
              name: 'Riolu',
              category: 'Pokemon',
              stage,
              set,
              legal: { standard: true },
            },
      })
    })
    await desktop.goto(url)
    await desktop.click('#signin')
    await desktop.locator('.tile').filter({ hasText: 'Mazo de práctica' }).waitFor()
    await desktop.evaluate(() => {
      const key = 'pokecabinet.hosting-demo.v1'
      const data = JSON.parse(localStorage.getItem(key)!)
      const deck = data.groups.find((group: { kind: string }) => group.kind === 'casual')
      Object.assign(deck, { kind: 'official', format: 'standard', energy: {} })
      data.rows.find((row: { group: string }) => row.group === deck.id).qty = 2
      localStorage.setItem(key, JSON.stringify(data))
    })
    await desktop.reload()
    await desktop.locator('.tile').filter({ hasText: 'Mazo de práctica' }).click()
    const progress = desktop.locator('#reviewProgress')
    const refresh = desktop.locator('#runReview')
    const rows = desktop.locator('#reviewRows')
    await desktop.click('#deckChecks summary')
    expect(
      await desktop.evaluate(() =>
        Object.keys(localStorage).filter(
          (key) => key.startsWith('cartadex.rules.') || key.startsWith('cartadex.price.'),
        ),
      ),
    ).toEqual([])
    await desktop.click('#composition summary')
    const basics = desktop
      .locator('#composition .row')
      .filter({ hasText: 'Pokémon básicos' })
      .locator('b')
    await expect(progress).toHaveText('Se actualizaron 1 fichas.')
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
        await route.fulfill({ status: 503, headers, json: {} })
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
  } finally {
    await server.close()
  }
})
