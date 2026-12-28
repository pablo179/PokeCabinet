import {
  cardKey,
  consolidate,
  modifiedKey,
  rowId,
  groupSettings,
  type Group,
  type Stock,
  type Inventory,
} from './model.ts'
import { energyTypes, type Energies } from '../energies/energyTypes.ts'
import { readValue, revisedValue, type PriceLookup } from '../pricing/valuation.ts'

function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('Datos de inventario inválidos')
}
export function objectData(value: unknown): Record<string, unknown> {
  requireValid(value && typeof value === 'object' && !Array.isArray(value))
  return value as Record<string, unknown>
}
function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
export function revision(input: unknown) {
  if (input === undefined) return 0
  const meta = objectData(input)
  requireValid(nonnegative(meta.rev))
  return meta.rev
}

function readGroup(id: string, raw: unknown): Group {
  const data = objectData(raw)
  requireValid(typeof data.name === 'string' && data.name.trim())
  const energy: Energies = {}
  const amounts = objectData(data.energy ?? {})
  for (const { name } of energyTypes) {
    const qty = amounts[name]
    if (qty === undefined) continue
    requireValid(nonnegative(qty) && qty <= 999999)
    if (qty) energy[name] = qty
  }
  return {
    id,
    name: data.name,
    order: nonnegative(data.order) ? data.order : 0,
    energy,
    ...groupSettings(data),
  }
}

function readStock(input: unknown): Stock {
  const { name, code, number, qty, group } = objectData(input)
  requireValid(typeof group === 'string')
  requireValid(
    typeof code === 'string' &&
      code.trim() &&
      typeof number === 'string' &&
      number.split('/')[0].trim(),
  )
  requireValid(typeof name === 'string' && nonnegative(qty) && qty > 0)
  return { name, code, number, qty, group }
}

export function decodeInventory(
  meta: unknown,
  records: unknown[],
  prefs: Inventory['prefs'],
): Inventory {
  const rev = revision(meta)
  const fields = meta === undefined ? {} : objectData(objectData(meta).groups)
  const groups = Object.entries(fields)
    .filter(([id]) => /^[0-9a-f-]{36}$/i.test(id))
    .map(([id, data]) => readGroup(id, data))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const ids = new Set(groups.map((group) => group.id))
  // Firestore puede entregar la eliminación del grupo antes que la de sus existencias.
  const active = records.filter((record) => {
    const { group } = objectData(record)
    requireValid(typeof group === 'string' && /^[0-9a-f-]{36}$/i.test(group))
    return ids.has(group)
  })
  const rows = consolidate(active.map(readStock))
  const stamps = fields._modified as Record<string, Record<string, unknown>> | undefined
  for (const row of rows) {
    const stamp = stamps?.[row.group]?.[modifiedKey(row)]
    row.modified = nonnegative(stamp) ? stamp : 0
  }
  return { groups, rows, rev, prefs }
}

export function fields({ group, code, number, name, qty }: Stock) {
  return { group, code, number, name, qty }
}

// El plan es independiente de Firebase. Se aplica sobre la revisión leída dentro de la transacción.
export function planChanges(previous: Inventory, next: Inventory, now: number) {
  if (next.rev !== previous.rev) throw Error('stale')
  const before = new Map(previous.rows.map((r) => [rowId(r), fields(r)]))
  const changed = new Map<string, Stock>()
  const rows = next.rows.map((row) => {
    const id = rowId(row)
    const data = fields(row)
    const original = before.get(id)
    before.delete(id)
    if (original && JSON.stringify(data) === JSON.stringify(original)) return row
    changed.set(id, data)
    return { ...row, modified: now }
  })
  const groups: Record<string, unknown> = {}
  const seen = new Set<string>()
  const modified: Record<string, Record<string, number>> = {}
  next.groups.forEach((group, order) => {
    requireValid(/^[0-9a-f-]{36}$/i.test(group.id) && !Object.hasOwn(groups, group.id))
    readGroup(group.id, group)
    groups[group.id] = {
      name: group.name,
      order,
      energy: group.energy ?? {},
      ...groupSettings(group),
    }
  })
  for (const row of rows) {
    if (!Object.hasOwn(groups, row.group) || !Number.isSafeInteger(row.qty) || row.qty <= 0)
      throw Error('Existencia inválida')
    if (row.key !== cardKey(row.code, row.number)) throw Error('Impresión inválida')
    requireValid(!seen.has(rowId(row)))
    seen.add(rowId(row))
    if (row.modified) (modified[row.group] ??= {})[modifiedKey(row)] = row.modified
  }
  if (Object.keys(modified).length) groups._modified = modified
  return { groups, rows, changed, removed: [...before.keys()] }
}

export function prepareCommit(
  previous: Inventory,
  next: Inventory,
  meta: unknown,
  replaceAll: boolean,
  prices: PriceLookup,
  now: number,
) {
  if (revision(meta) !== next.rev) throw Error('stale')
  const patch = planChanges(previous, next, now)
  const value = revisedValue(replaceAll ? null : readValue(meta), previous, next, prices)
  const groups = { ...(objectData(meta ?? {}).groups as Record<string, unknown>) }
  for (const id of Object.keys(groups)) {
    if (/^[0-9a-f-]{36}$/i.test(id) || id === '_modified') delete groups[id]
  }
  const rev = next.rev + 1
  return {
    state: { ...next, rows: patch.rows, rev },
    value,
    changed: patch.changed,
    removed: patch.removed,
    meta: { groups: { ...groups, ...patch.groups, _valuation: value }, rev },
  }
}
