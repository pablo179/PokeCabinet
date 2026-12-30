/* global console, process, URL */
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
const types = {
  feat: 'funcionalidad',
  fix: 'corrección',
  refactor: 'reestructuración',
  perf: 'rendimiento',
  test: 'pruebas',
  docs: 'documentación',
  style: 'formato',
  build: 'compilación',
  ci: 'automatización',
  chore: 'mantenimiento',
  revert: 'reversión',
}

function suggest(files) {
  const areas = new Set(
    files.map((file) => {
      const [dir, feature, name] = file.split('/')
      if (dir === 'src' && name) return feature === 'features' ? name : feature
      if (dir === 'integration' || dir === 'domain-tests' || file.includes('.test.')) return 'tests'
      if (dir === 'docs' || file.endsWith('.md')) return 'docs'
      if (dir === '.github') return 'ci'
      if (dir === 'firebase' || dir === 'scripts') return dir
    }),
  )
  const [scope] = areas
  if (areas.size !== 1 || !scope || !/^[a-z0-9-]+$/.test(scope)) return {}
  if (scope === 'docs' || scope === 'ci') return { type: scope }
  if (scope === 'tests') return { type: 'test' }
  return { scope }
}

async function confirm(ask, question) {
  return ['s', 'sí', 'si'].includes((await ask(question + ' [s/N]')).toLowerCase())
}

async function commit(ask, branch) {
  const tree = git('write-tree')
  const files = git('diff', '--cached', '--name-only', '-z').split('\0').filter(Boolean)
  if (!files.length) throw Error('Prepara un cambio con git add -p o git add <archivo>.')
  git('diff', '--cached', '--check')
  console.log(git('diff', '--cached', '--stat'))
  const suggestion = suggest(files)
  console.log(
    Object.entries(types)
      .map(([key, label]) => key + ' = ' + label)
      .join(' · '),
  )
  const type = await ask('Tipo', suggestion.type)
  if (!Object.hasOwn(types, type)) throw Error('Elige uno de los tipos de la lista.')
  const scope = await ask(
    'Área opcional, por ejemplo inventory o ui. Usa - para omitir',
    suggestion.scope,
  )
  if (scope && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(scope))
    throw Error('Usa minúsculas, números y guiones en el área.')
  const summary = await ask('¿Qué cambia? Empieza con un verbo, sin punto final')
  if (!summary || summary.endsWith('.')) throw Error('Escribe un resumen sin punto final.')
  const reason = await ask('¿Por qué se necesita? (opcional)')
  const breaking = await ask('Si rompe compatibilidad, explica cómo migrar (Enter para omitir)')
  const title = type + (scope ? '(' + scope + ')' : '') + (breaking ? '!' : '') + ': ' + summary
  if ([...title].length > 72) throw Error('El título supera 72 caracteres. Acorta el resumen.')
  const message = [title, reason, breaking && 'BREAKING CHANGE: ' + breaking]
    .filter(Boolean)
    .join('\n\n')
  console.log('\n' + message + '\n')
  if (!(await confirm(ask, '¿Crear este commit?'))) return
  if (branch !== git('branch', '--show-current') || tree !== git('write-tree'))
    throw Error('Cambió la selección de Git. Revisa git diff --cached y repite el comando.')
  execFileSync('git', ['commit', '-F', '-'], {
    input: message + '\n',
    stdio: ['pipe', 'inherit', 'inherit'],
  })
}

async function pullRequest(ask, option, branch) {
  const preview = option === '--preview'
  if (!preview && git('status', '--porcelain'))
    throw Error('Confirma o guarda los cambios pendientes antes del PR.')
  const remote = git('remote', 'get-url', 'origin')
  const repo = remote.match(
    /^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/,
  )?.[1]
  if (!repo || git('remote', 'get-url', '--push', 'origin') !== remote)
    throw Error('Revisa las rutas de lectura y escritura de origin en GitHub.')
  if (!preview) execFileSync('git', ['fetch', '--no-tags', 'origin', 'main'], { stdio: 'inherit' })
  const head = git('rev-parse', 'HEAD')
  const base = 'origin/main'
  const diff = git('diff', '--shortstat', base + '...' + head).trim()
  if (!diff) throw Error('La rama no tiene cambios frente a ' + base + '.')
  const commits = git('log', '--no-merges', '--format=%s', base + '..' + head)
    .split('\n')
    .filter(Boolean)
  const template = readFileSync(
    new URL('../.github/pull_request_template.md', import.meta.url),
    'utf8',
  )
  console.log(branch + ' → main · ' + diff)
  const fallback = commits.length === 1 ? commits[0] : branch.split('/').at(-1).replaceAll('-', ' ')
  const title = preview ? fallback : await ask('Título del PR', fallback)
  if (!title) throw Error('Escribe el título del PR.')
  const fields = {
    context: '¿Qué problema resuelve?',
    changes: '¿Qué cambia para quien lo usa?',
    steps: '¿Cómo puede comprobarlo otra persona?',
    evidence: '¿Qué probaste y con qué resultado?',
    risks: '¿Qué riesgos hay y cómo se revierte?',
  }
  let body = template
  for (const [key, question] of Object.entries(fields)) {
    let answer = preview ? '' : await ask(question)
    if (key === 'changes') {
      const list = commits
        .slice(0, 10)
        .map((subject) => '- ' + subject)
        .join('\n')
      const more = commits.length > 10 ? '\n\nY ' + (commits.length - 10) + ' commits más.' : ''
      answer = [answer, list + more, diff].filter(Boolean).join('\n\n')
    }
    body = body.replace('<!-- ' + key + ' -->', () => answer || '_Pendiente_')
  }
  console.log('\n' + title + '\n\n' + body)
  if (preview) return
  const file = git('rev-parse', '--git-path', 'pull-request.md')
  writeFileSync(file, body)
  const url =
    'https://github.com/' +
    repo +
    '/compare/main...' +
    encodeURIComponent(branch) +
    '?expand=1&title=' +
    encodeURIComponent(title)
  console.log('Descripción local: ' + file + '\nComparar en GitHub: ' + url)
  const draft = option === '--draft'
  if (draft) {
    if (spawnSync('gh', ['--version']).status !== 0)
      throw Error(
        'Instala GitHub CLI y ejecuta gh auth login, o usa el enlace y la descripción local.',
      )
    execFileSync('gh', ['auth', 'status', '--hostname', 'github.com'], { stdio: 'ignore' })
  }
  const question = draft
    ? '¿Subir la rama y abrir el borrador en GitHub?'
    : '¿Subir la rama a origin?'
  if (!(await confirm(ask, question))) return
  if (branch !== git('branch', '--show-current') || head !== git('rev-parse', 'HEAD'))
    throw Error('La rama cambió. Vuelve a preparar el PR.')
  execFileSync('git', ['push', '-u', 'origin', 'HEAD'], { stdio: 'inherit' })
  if (draft)
    execFileSync(
      'gh',
      [
        'pr',
        'create',
        '--repo',
        repo,
        '--base',
        'main',
        '--head',
        branch,
        '--draft',
        '--title',
        title,
        '--body-file',
        file,
      ],
      { stdio: 'inherit' },
    )
}

async function main() {
  const [command, option, ...extra] = process.argv.slice(2)
  if (
    extra.length ||
    !['commit', 'pr'].includes(command) ||
    (option && (command !== 'pr' || !['--preview', '--draft'].includes(option)))
  )
    throw Error('Usa npm run commit o npm run pr [-- --preview | --draft].')
  const branch = git('branch', '--show-current')
  if (!branch || branch === 'main')
    throw Error('Trabaja en una rama de cambios. Ejemplo: git switch -c fix/cantidad')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const lines = rl[Symbol.asyncIterator]()
  async function ask(label, fallback = '') {
    process.stdout.write(label + (fallback ? ' [' + fallback + ']' : '') + ': ')
    const line = await lines.next()
    if (line.done) throw Error('Entrada cancelada.')
    const value = line.value.trim()
    return value === '-' && fallback ? '' : value || fallback
  }
  try {
    if (command === 'commit') await commit(ask, branch)
    else await pullRequest(ask, option, branch)
  } finally {
    rl.close()
  }
}
main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
