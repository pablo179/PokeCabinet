import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'

const deck = readFileSync('public/deck-review.js', 'utf8')
const html = readFileSync('src/application.html', 'utf8')

// Inspeccionar literales sin ejecutar el código de la aplicación.
function literal(source, name) {
  const file = ts.createSourceFile(name + '.js', source, ts.ScriptTarget.Latest)
  const found = []
  function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(file) === name)
      found.push(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(found.length, 1, name)
  return found[0]
}
function fields(node) {
  assert(ts.isObjectLiteralExpression(node))
  const keys = new Map()
  for (const prop of node.properties) {
    assert(ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name))
    assert(!keys.has(prop.name.text), 'Clave duplicada: ' + prop.name.text)
    keys.set(prop.name.text, prop.initializer)
  }
  return keys
}
function list(node, pattern) {
  assert(ts.isArrayLiteralExpression(node) && node.elements.length)
  const values = node.elements.map((item) => {
    assert(ts.isStringLiteral(item) && pattern.test(item.text), 'Valor inválido en la lista')
    return item.text
  })
  assert.equal(new Set(values).size, values.length, 'Valores repetidos')
  return values
}
test('Formato de prohibiciones', () => {
  const formats = fields(literal(html.split('<script>').at(-1), 'bans'))
  assert.deepEqual([...formats.keys()].sort(), ['expanded', 'standard'])
  for (const rules of formats.values())
    for (const [code, numbers] of fields(rules)) {
      assert.match(code, /^[A-Z][A-Z0-9-]*$/)
      list(numbers, /^[A-Z]*[1-9]\d*[A-Z]?$/)
    }
})
test('Rotación y fecha de revisión', () => {
  const marks = list(literal(deck, 'marks'), /^[A-Z]$/)
  const ranges = [...deck.matchAll(/\[A-([A-Z])\]/g)].map((match) => match[1])
  assert(
    ranges.length >= 2 && ranges.every((end) => end.charCodeAt(0) + 1 === marks[0].charCodeAt(0)),
    'Revisa los rangos fuera de rotación',
  )
  for (let i = 1; i < marks.length; i++)
    assert.equal(marks[i].charCodeAt(0), marks[i - 1].charCodeAt(0) + 1)
  const date = literal(deck, 'rulesDate')
  assert(ts.isStringLiteral(date))
  assert.equal(new Date(date.text).toISOString().slice(0, 10), date.text)
})
