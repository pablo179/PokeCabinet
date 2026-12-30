import emulatorConfig from '../../firebase/firebase.emulators.json' with { type: 'json' }

const { emulators } = emulatorConfig

export async function missingEmulators() {
  const endpoints: [string, typeof emulators.auth, string][] = [
    ['Auth', emulators.auth, '/emulator/v1/projects/demo-pokecabinet/config'],
    [
      'Firestore',
      emulators.firestore,
      '/v1/projects/demo-pokecabinet/databases/(default)/documents/inventory?pageSize=1',
    ],
  ]
  const failed = await Promise.all(
    endpoints.map(async ([name, host, path]) => {
      try {
        if (host.host !== '127.0.0.1') throw Error()
        const response = await fetch('http://127.0.0.1:' + host.port + path, {
          signal: AbortSignal.timeout(2500),
          redirect: 'error',
          headers: { Authorization: 'Bearer owner' },
        })
        const data = await response.json()
        if (response.ok && data && typeof data === 'object' && !data.error) return ''
      } catch {
        /* Mostrar todos los emuladores inaccesibles juntos. */
      }
      return name
    }),
  )
  return failed.filter(Boolean)
}

export async function checkEmulators() {
  const failed = await missingEmulators()
  if (failed.length)
    throw Error('Emuladores locales sin conexión: ' + failed.join(', ') + '. Ejecuta npm run dev.')
}
