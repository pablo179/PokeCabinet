import { energyTypes, type Energies } from '../energies/energyTypes.ts'

export type GroupSettings =
  { kind: 'collection' | 'casual' } | { kind: 'official'; format: 'standard' | 'expanded' }

export type Group = GroupSettings & {
  id: string
  name: string
  order?: number
  energy: Energies
}

export interface Printing {
  code: string
  number: string
  name: string
}
export interface Stock extends Printing {
  group: string
  qty: number
}
export interface Row extends Stock {
  key: string
  modified?: number
}
export interface Location {
  id: string
  name: string
  qty: number
}
export interface Inventory {
  groups: Group[]
  rows: Row[]
  rev: number
  prefs: { code?: string; group?: string }
}

export const norm = (text: string) => text.trim().replace(/\s+/g, ' ').toUpperCase()

export function groupSettings(group?: { kind?: unknown; format?: unknown }): GroupSettings {
  if (group?.kind === 'official')
    return { kind: 'official', format: group.format === 'expanded' ? 'expanded' : 'standard' }
  return { kind: group?.kind === 'casual' ? 'casual' : 'collection' }
}

export function cardKey(code: string, number: string) {
  return JSON.stringify([code, number.split('/')[0].replace(/^([A-Z]*)0+(?=\d)/, '$1')])
}

export function rowId(row: Pick<Row, 'group' | 'key'>) {
  return row.group + '_' + encodeURIComponent(row.key)
}

export function modifiedKey(row: Pick<Row, 'key'>) {
  return encodeURIComponent(row.key).replaceAll('.', '%2E')
}

export function total(rows: readonly Pick<Row, 'qty'>[]) {
  return rows.reduce((sum, row) => sum + row.qty, 0)
}

export function consolidate(records: readonly Stock[]): Row[] {
  const merged = new Map<string, Row>()
  const names = new Map<string, string>()
  for (const { code, number, name, qty, group } of records) {
    if (!Number.isSafeInteger(qty) || qty <= 0) throw Error('Cantidad inválida')
    const key = cardKey(code, number)
    const index = JSON.stringify([group, key])
    if (name && !names.has(key)) names.set(key, name)
    const row = merged.get(index) ?? { code, number, name, qty: 0, group, key }
    if (!row.number.includes('/') && number.includes('/')) row.number = number
    row.qty += qty
    if (!Number.isSafeInteger(row.qty)) throw Error('Cantidad inválida')
    merged.set(index, row)
  }
  return Array.from(merged.values(), (row) => ({ ...row, name: names.get(row.key) ?? '' }))
}

export function merge(rows: readonly Row[], row: Row) {
  const match = rows.find((r) => r.key === row.key && r.group === row.group)
  if (!match) return [...rows, { ...row }]
  const qty = match.qty + row.qty
  if (!Number.isSafeInteger(qty) || qty <= 0) throw Error('Cantidad inválida')
  return rows.map((r) => (r === match ? { ...r, qty } : r))
}

export function inventoryCards({ rows, groups }: Pick<Inventory, 'groups' | 'rows'>) {
  const names = new Map(groups.map((group) => [group.id, group.name]))
  const entries = new Map<string, Row & { locations: Location[] }>()
  for (const row of rows) {
    const card = entries.get(row.key) ?? { ...row, qty: 0, locations: [] as Location[] }
    card.modified = Math.max(card.modified ?? 0, row.modified ?? 0)
    card.qty += row.qty
    card.locations.push({ id: row.group, name: names.get(row.group) ?? '', qty: row.qty })
    entries.set(row.key, card)
  }
  return [...entries.values()].sort((a, b) =>
    (a.name || a.code).localeCompare(b.name || b.code, 'es', { numeric: true }),
  )
}

export function energyEntries(group: Pick<Group, 'energy'>) {
  return energyTypes.flatMap(({ name, icon }) => {
    const quantity = group.energy?.[name] ?? 0
    return Number.isSafeInteger(quantity) && quantity > 0
      ? [
          {
            type: name,
            icon: icon.split('/').pop()!.slice('energy-'.length, -'.svg'.length),
            quantity,
          },
        ]
      : []
  })
}

export function energyCount(group: Pick<Group, 'energy'>) {
  return energyEntries(group).reduce((sum, entry) => sum + entry.quantity, 0)
}
