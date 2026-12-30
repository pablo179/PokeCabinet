/* global process, URL */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./contribute.mjs', import.meta.url))

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'pokecabinet-git-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const env = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(cwd, 'empty.gitconfig'),
  }
  for (const name of [
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'GIT_COMMON_DIR',
    'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  ])
    delete env[name]
  const git = (...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim()
  const run = (args, answers = []) =>
    spawnSync(process.execPath, [script, ...args], {
      cwd,
      env,
      input: answers.join('\n') + '\n',
      encoding: 'utf8',
    })
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Prueba local')
  git('config', 'user.email', 'local@example.invalid')
  git('commit', '--allow-empty', '-qm', 'Inicial')
  git('remote', 'add', 'origin', 'https://github.com/example/demo.git')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  const stage = () => {
    mkdirSync(join(cwd, 'src/ui'), { recursive: true })
    writeFileSync(join(cwd, 'src/ui/Card.tsx'), 'cantidad\n')
    git('add', 'src/ui/Card.tsx')
  }
  return { cwd, git, run, stage }
}

test('Protege main, exige archivos preparados y permite cancelar sin perder la selección', (t) => {
  const { git, run, stage } = fixture(t)
  assert.match(run(['commit']).stderr, /rama de cambios/)
  git('switch', '-q', '-c', 'fix/cartas')
  assert.match(run(['commit']).stderr, /git add/)
  stage()
  const before = git('write-tree')
  const result = run(['commit'], ['fix', '', 'Mostrar la cantidad', '', '', ''])
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /fix\(ui\): Mostrar la cantidad/)
  assert.equal(git('write-tree'), before)
  assert.equal(git('rev-list', '--count', 'HEAD'), '1')
})

test('El commit respeta la selección parcial y el PR solo usa cambios confirmados de la rama', (t) => {
  const { git, run, stage, cwd } = fixture(t)
  git('switch', '-q', '-c', 'fix/cartas')
  stage()
  writeFileSync(join(cwd, 'src/ui/Card.tsx'), 'dato privado\n')
  const result = run(['commit'], ['fix', '', 'Mostrar la cantidad', 'Faltaba el total', '', 's'])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(git('show', 'HEAD:src/ui/Card.tsx'), 'cantidad')
  assert.equal(git('log', '-1', '--format=%B'), 'fix(ui): Mostrar la cantidad\n\nFaltaba el total')
  assert.match(run(['pr', '--draft']).stderr, /cambios pendientes/)
  const preview = run(['pr', '--preview'])
  assert.equal(preview.status, 0, preview.stderr)
  assert.match(preview.stdout, /- fix\(ui\): Mostrar la cantidad/)
  assert.match(preview.stdout, /¿Cómo comprobarlo\?/)
  assert.doesNotMatch(preview.stdout, /dato privado|Inicial|<!-- changes -->/)
})
