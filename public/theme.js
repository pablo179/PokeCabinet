// Script clásico: se ejecuta antes de cargar React y las hojas de estilo.
const initialTheme = (() => {
  const key = 'pokecabinet.theme'
  const system = matchMedia('(prefers-color-scheme: dark)')
  let preference = null
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'light' || saved === 'dark') preference = saved
  } catch {
    /* El navegador puede restringir el almacenamiento. */
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  function apply(mode) {
    document.documentElement.dataset.theme = mode
    meta.content = mode === 'dark' ? '#202827' : '#F3F2ED'
  }
  apply(preference ?? (system.matches ? 'dark' : 'light'))
  return { key, preference, system, apply }
})()
