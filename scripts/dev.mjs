import { missingEmulators } from '../src/build/checkEmulators.ts'
import process from 'node:process'
import console from 'node:console'
import { setTimeout } from 'node:timers'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createServer, createConnection } from 'node:net'
import { join, delimiter } from 'node:path'
import { once } from 'node:events'

const windows = process.platform === 'win32'
function prepareJava() {
  const candidates = []
  if (process.env.JAVA_HOME) candidates.push(process.env.JAVA_HOME)
  if (windows && process.env.ProgramFiles) {
    const dir = join(process.env.ProgramFiles, 'Java')
    if (existsSync(dir)) {
      for (const folder of readdirSync(dir).sort().reverse()) {
        if (folder.startsWith('jdk-')) candidates.push(join(dir, folder))
      }
    }
  }
  for (const folder of candidates) {
    const bin = join(folder, 'bin')
    if (existsSync(join(bin, windows ? 'java.exe' : 'java'))) {
      process.env.PATH = bin + delimiter + process.env.PATH
      return
    }
  }
  if (spawnSync('java', ['-version']).status === 0) return
  throw Error('Instala Java 21 o superior y configura JAVA_HOME o PATH.')
}

async function serve(connection) {
  const { createServer: createViteServer } = await import('vite')
  const server = await createViteServer({ clearScreen: false })
  try {
    await server.listen()
    server.printUrls()
    console.log('Ctrl+C para cerrar PokéCabinet y los emuladores de esta sesión.')
    await new Promise((resolve) => {
      process.once('SIGINT', resolve)
      process.once('SIGTERM', resolve)
      connection?.once('close', resolve)
      if (connection?.destroyed) resolve()
    })
  } finally {
    await server.close()
  }
}

// Firebase ejecuta esta función cuando ambos emuladores aceptan conexiones.
// El canal local mantiene vivo emulators:exec mientras la aplicación esté abierta.
async function split() {
  const name = '\\\\.\\pipe\\pokecabinet-' + randomUUID()
  const hub = createServer()
  hub.listen(name)
  await once(hub, 'listening')
  const connected = once(hub, 'connection')
  const terminal = spawn(
    'wt.exe',
    [
      '-w',
      '0',
      'split-pane',
      '-V',
      '-d',
      process.cwd(),
      '--title',
      'PokéCabinet · Vite',
      process.execPath,
      'scripts/dev.mjs',
      'panel',
      name,
    ],
    { stdio: 'inherit' },
  )
  try {
    const [socket] = await Promise.race([
      connected,
      once(terminal, 'exit').then(([code]) => {
        if (code !== 0) throw Error('Windows Terminal devolvió ' + code)
        return connected
      }),
      new Promise((_, reject) => {
        setTimeout(() => reject(Error('El panel de Vite no respondió.')), 15000).unref()
      }),
    ])
    hub.close()
    terminal.unref()
    if (!socket.destroyed) await once(socket, 'close')
  } finally {
    if (hub.listening) hub.close()
  }
}

async function start(command = 'node scripts/dev.mjs ready') {
  prepareJava()
  const args = [
    'emulators:exec',
    '--config',
    'firebase/firebase.emulators.json',
    '--only',
    'auth,firestore',
    '--project',
    'demo-pokecabinet',
    command,
  ]
  const firebase = spawn(
    process.execPath,
    ['node_modules/firebase-tools/lib/bin/firebase.js', ...args],
    { stdio: 'inherit', env: mode === 'test' ? { ...process.env, CI: 'true' } : process.env },
  )
  // Firebase recibe Ctrl+C en la misma consola y espera el cierre de Firestore.
  process.on('SIGINT', () => {})
  const [code] = await once(firebase, 'exit')
  process.exitCode = code ?? 1
}

const [mode, pipe] = process.argv.slice(2)
const canSplit =
  windows &&
  process.env.POKECABINET_SINGLE !== '1' &&
  spawnSync('where.exe', ['wt.exe']).status === 0

if (mode === 'panel') {
  const connection = createConnection(pipe)
  await once(connection, 'connect')
  try {
    await serve(connection)
  } finally {
    connection.end()
  }
} else if (mode === 'ready') {
  if (canSplit && (process.env.WT_SESSION || process.env.POKECABINET_TERMINAL)) {
    try {
      await split()
    } catch (error) {
      console.warn('No se pudo dividir la terminal.', error.message)
      await serve()
    }
  } else await serve()
} else if (mode === 'test') {
  const missing = await missingEmulators()
  if (missing.length === 2) await start('npm run test:browser')
  else if (missing.length)
    throw Error(
      'Falta ' + missing.join(', ') + '. Reinicia npm run dev para iniciar ambos emuladores.',
    )
  else {
    console.log('Usando Auth y Firestore locales ya activos.')
    const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'test:browser'], {
      stdio: 'inherit',
    })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
  }
} else if (
  !mode &&
  canSplit &&
  !process.env.WT_SESSION &&
  process.stdout.isTTY &&
  !process.env.CI
) {
  // Desde VS Code o una consola clásica, abre la sesión en Windows Terminal.
  const result = spawnSync(
    'wt.exe',
    [
      '-w',
      'new',
      'new-tab',
      '-d',
      process.cwd(),
      '--title',
      'PokéCabinet · Firebase',
      process.execPath,
      'scripts/dev.mjs',
      'terminal',
    ],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) {
    console.warn('No se pudo abrir Windows Terminal. Usando esta consola.')
    process.env.POKECABINET_SINGLE = '1'
    await start()
  }
} else {
  if (mode === 'terminal') process.env.POKECABINET_TERMINAL = '1'
  await start()
}
