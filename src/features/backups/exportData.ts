import {
  energyCount,
  energyEntries,
  groupSettings,
  total,
  type Inventory,
  type Group,
  type Row,
} from '../inventory/model.ts'

interface BackupCard {
  name: string
  expansion: string
  number: string
  quantity: number
  locations: { group: string; quantity: number; number?: string }[]
  metadata: unknown
}
export function exportData(
  state: Inventory,
  id: string,
  deckReview: { read: (key: string) => unknown; analyze: (group: Group, items: Row[]) => unknown },
  date = new Date(),
) {
  const groups = id ? state.groups.filter((g) => g.id === id) : state.groups
  if (id && !groups.length) throw Error('Grupo inexistente')
  const rows = (id: string) => state.rows.filter((r) => r.group === id)
  const names = new Map(groups.map((g) => [g.id, g.name]))
  const items = id ? rows(id) : state.rows
  const cards = new Map<string, BackupCard>()
  for (const r of items) {
    if (!cards.has(r.key))
      cards.set(r.key, {
        name: r.name,
        expansion: r.code,
        number: r.number,
        quantity: 0,
        locations: [],
        metadata: null,
      })
    const card = cards.get(r.key)!
    card.metadata = deckReview.read(r.key) || null
    card.quantity += r.qty
    const location: BackupCard['locations'][number] = {
      group: names.get(r.group)!,
      quantity: r.qty,
    }
    if (r.number !== card.number) location.number = r.number
    card.locations.push(location)
  }
  const basicEnergies = groups.flatMap((g) =>
    energyEntries(g).map(({ type, quantity }) => ({ group: g.name, type, quantity })),
  )
  const data = {
    deckReports: [] as unknown[],
    format: 'PokéCabinet',
    version: 2,
    scope: id ? 'group' : 'inventory',
    exportedAt: date.toISOString(),
    groups: [...names.values()],
    groupSettings: groups.map((g) => ({ group: g.name, ...groupSettings(g) })),
    totalQuantity: total(items) + (id ? energyCount(groups[0]) : 0),
    cards: [...cards.values()],
    basicEnergies,
  }
  data.deckReports = groups
    .filter((g) => groupSettings(g).kind !== 'collection')
    .map((g) => deckReview.analyze(g, rows(g.id)))
  return data
}
