import { useLayoutEffect, useState } from 'react'

type Mode = 'light' | 'dark'
export type ThemeSettings = {
  key: string
  preference: Mode | null
  system: MediaQueryList
  apply: (mode: Mode) => void
}

export function useTheme({ preference, system, key, apply }: ThemeSettings) {
  const [manual, select] = useState(preference)
  const [darkSystem, setDarkSystem] = useState(system.matches)
  const mode = manual ?? (darkSystem ? 'dark' : 'light')
  const next = mode === 'dark' ? 'light' : 'dark'
  useLayoutEffect(() => {
    if (manual) return
    const update = () => setDarkSystem(system.matches)
    system.addEventListener('change', update)
    update()
    return () => system.removeEventListener('change', update)
  }, [system, manual])
  useLayoutEffect(() => apply(mode), [apply, mode])

  function toggle() {
    select(next)
    try {
      localStorage.setItem(key, next)
    } catch {
      /* La elección sigue activa en esta pestaña. */
    }
  }
  return { toggle, label: mode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro' }
}
