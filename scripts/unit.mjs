import process from 'node:process'
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
const modules = process.argv.slice(2)
const files = readdirSync('domain-tests').filter((name) => name.endsWith('.test.ts'))
const selected = modules.length ? modules.map((name) => name + '.test.ts') : files
for (const file of selected) {
  if (!files.includes(file))
    throw Error('Módulo desconocido. Opciones: ' + files.map((f) => f.split('.')[0]).join(', '))
}
const result = spawnSync(
  process.execPath,
  ['--test', ...selected.map((file) => 'domain-tests/' + file)],
  { stdio: 'inherit' },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
