import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const palettePath = resolve('public/poke-assets/palette.json')
const stylesheet = 'virtual:palette.css'

function generateStyles() {
  const { brand, themes } = JSON.parse(readFileSync(palettePath, 'utf8'))
  return ['light', 'dark']
    .map((mode) => {
      const variables = {
        ...themes[mode],
        wordmark: mode === 'light' ? brand.wordmarkLight : brand.wordmarkDark,
      }
      const rules = Object.entries(variables).map(([key, color]) => {
        if (!/^[a-zA-Z]+$/.test(key) || !/^#[a-f0-9]{6}$/i.test(String(color)))
          throw new Error('Token de paleta inválido: ' + key)
        return '--' + key + ':' + color + ';'
      })
      return ':root[data-theme="' + mode + '"]{color-scheme:' + mode + ';' + rules.join('') + '}'
    })
    .join(String.fromCharCode(10))
}

export function palettePlugin(): Plugin {
  return {
    name: 'pokecabinet-palette',
    resolveId(id) {
      if (id === stylesheet) return '\0' + stylesheet
    },
    load(id) {
      if (id !== '\0' + stylesheet) return
      this.addWatchFile(palettePath)
      return generateStyles()
    },
    handleHotUpdate(ctx) {
      if (resolve(ctx.file) !== palettePath) return
      const css = ctx.server.moduleGraph.getModuleById('\0' + stylesheet)
      if (css) return [css]
    },
  }
}
