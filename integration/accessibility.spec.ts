import { test, expect } from '@playwright/test'
import { signIn, openGroup, saveDialog } from './inventoryHelpers'
import { createRequire } from 'node:module'
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
for (const theme of ['light', 'dark'] as const)
  test('Foco, tacto y contraste en ' + theme, async ({ browser }) => {
    test.setTimeout(120000)
    const page = await browser.newPage({
      hasTouch: true,
      colorScheme: theme,
      viewport: { width: 320, height: 640 },
    })
    try {
      await signIn(page, 'http://127.0.0.1:5193/')
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await page.addScriptTag({ path: axe })
      async function inspect(name: string) {
        const issues = await page.evaluate(async () => {
          const engine = (window as unknown as { axe: typeof import('axe-core') }).axe
          const result = await engine.run(document, { runOnly: ['color-contrast'] })
          const targets = [
            ...(document.querySelectorAll('dialog[open]').length
              ? document.querySelectorAll(
                  'dialog[open] button,dialog[open] input,dialog[open] select',
                )
              : document.querySelectorAll('button,input,select')),
          ]
            .filter((e) => e.checkVisibility() && !e.matches(':disabled'))
            .filter((e) => {
              const r = e.getBoundingClientRect()
              return r.width < 44 || r.height < 44
            })
            .map((e) => e.id || e.className || e.outerHTML.slice(0, 40))
          return {
            targets,
            contrast: result.violations.flatMap((v) =>
              v.nodes.map((n) => [n.target, n.failureSummary?.slice(-135)]),
            ),
          }
        })
        expect.soft(issues, name + ' ' + theme).toEqual({ targets: [], contrast: [] })
        await page.keyboard.press('Tab')
        const focus = page.locator(':focus')
        await expect(focus).toBeVisible()
        await expect(focus).toHaveCSS('outline-style', 'solid')
        await expect(focus).toHaveCSS('outline-width', '3px')
        await expect(focus).toBeInViewport()
      }
      await inspect('inicio')
      await page.tap('#new')
      await inspect('crear')
      await page.fill('#title', 'Accesibilidad')
      await page.selectOption('#kind', 'casual')
      await saveDialog(page)
      await openGroup(page, 'Accesibilidad')
      await page.tap('#here')
      await inspect('registro')
      await page.fill('#code', 'MEG')
      await page.fill('#number', '076')
      await page.fill('#name', 'Riolu')
      await page.tap('#submit')
      await expect(page.locator('#number')).toHaveValue('')
      await expect(page.locator('#toast')).toContainText('Riolu')
      await page.tap('#return')
      await expect(page.locator('.groupTitle')).toContainText('Accesibilidad')
      await inspect('grupo')
      const opener = page.locator('.openCard')
      await opener.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('#viewer button').first()).toBeFocused()
      await inspect('vista ampliada')
      await page.keyboard.press('Escape')
      await expect(opener).toBeFocused()
      await page.tap('#addEnergy')
      const cancel = page.getByRole('button', { name: 'Cancelar', exact: true })
      await expect(cancel).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(page.locator('dialog[open] :focus')).toBeVisible()
      await inspect('energía')
      await expect(cancel).toBeFocused()
      await page.keyboard.press('Escape')
      await page.tap('.cardActions [title="Ajustar cantidad"]')
      await inspect('cantidad')
      await page.keyboard.press('Escape')
      await page.tap('#back')
      await page.tap('#general')
      await page.tap('#back')
      await expect(page.locator('#general')).toBeVisible()
      await page.tap('#general')
      await inspect('inventario')
    } finally {
      await page.close()
    }
  })
