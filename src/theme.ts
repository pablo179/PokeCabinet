const key = 'pokecabinet.theme'
const system = matchMedia('(prefers-color-scheme: dark)')
let preference: string | null = null
try {
  preference = localStorage.getItem(key)
} catch {
  /* Usar la preferencia del sistema. */
}
function applyTheme() {
  const dark = preference === 'dark' || (preference !== 'light' && system.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}
applyTheme()
system.addEventListener('change', applyTheme)
export function toggleTheme() {
  preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  applyTheme()
  try {
    localStorage.setItem(key, preference)
  } catch {
    /* Mantener la selección en esta pestaña. */
  }
}
