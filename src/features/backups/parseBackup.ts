import {
  cardKey,
  consolidate,
  energyCount,
  groupSettings,
  norm,
  total,
  type Group,
  type Row,
} from '../inventory/model.ts'
import { energyTypes } from '../energies/energyTypes.ts'

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Objeto inválido')
  return value as Record<string, unknown>
}

export function parseBackup(input: unknown) {
  const data = asRecord(input)
  const groupKinds = { official: true, collection: true, casual: true },
    deckFormats = { standard: true, expanded: true }

  function check(ok: unknown): asserts ok {
    if (!ok) throw Error('Respaldo inválido')
  }
  function valid(s: unknown, max: number, optional = false): s is string {
    return typeof s === 'string' && s.length <= max && s.trim() === s && (optional || s.length > 0)
  }
  check(typeof data.format === 'string' && typeof data.scope === 'string')
  check(
    ['PokéCabinet', 'Cartadex'].includes(data.format) &&
      data.version === 2 &&
      ['group', 'inventory'].includes(data.scope),
  )
  check(Array.isArray(data.groups) && Array.isArray(data.cards))
  check(data.scope !== 'group' || data.groups.length === 1)
  const ids = new Map<string, string>(),
    names = new Set<string>(),
    keys = new Set<string>(),
    records: Row[] = []
  for (const name of data.groups) {
    check(valid(name, 60) && !names.has(norm(name)))
    names.add(norm(name))
    ids.set(name, crypto.randomUUID())
  }
  for (const card of data.cards) {
    const { name, expansion: code, number, locations } = asRecord(card)
    check(valid(name, 100, true) && valid(code, 72) && norm(code) === code)

    const numberKey = (n: unknown) => {
      check(valid(n, 72) && /^[^\s/]+(?:\/[^\s/]+)?$/.test(n) && norm(n) === n)
      return cardKey(code, n)
    }
    const key = numberKey(number)

    check(!keys.has(key) && Array.isArray(locations) && locations.length > 0)
    keys.add(key)
    let sum = 0
    const used = new Set()
    for (const location of locations) {
      const { quantity: qty, number: local, group } = asRecord(location)
      const printed = local === undefined ? number : local
      check(typeof qty === 'number' && typeof group === 'string' && typeof printed === 'string')
      check(
        ids.has(group) &&
          !used.has(group) &&
          Number.isSafeInteger(qty) &&
          qty > 0 &&
          numberKey(printed) === key,
      )
      used.add(group)
      sum += qty
      records.push({ name, code, number: printed, key, qty, group: ids.get(group)! })
    }
    check(sum === card.quantity)
  }
  const groups: Group[] = [...ids].map(([name, id]) => ({
    name,
    id,
    energy: {},
    kind: 'collection',
  }))
  const byName = new Map(groups.map((g) => [g.name, g]))
  if (data.groupSettings !== undefined) {
    check(Array.isArray(data.groupSettings) && data.groupSettings.length === groups.length)
    const seen = new Set()
    for (const setting of data.groupSettings) {
      const config = asRecord(setting)
      check(typeof config.group === 'string' && typeof config.kind === 'string')
      check(config.format === undefined || typeof config.format === 'string')

      check(
        byName.has(config.group) &&
          !seen.has(config.group) &&
          Object.hasOwn(groupKinds, config.kind),
      )
      if (config.format !== undefined) check(Object.hasOwn(deckFormats, config.format))
      Object.assign(byName.get(config.group)!, groupSettings(config))
      seen.add(config.group)
    }
  }
  const entries = data.basicEnergies === undefined ? [] : data.basicEnergies
  check(Array.isArray(entries))
  for (const entry of entries) {
    const { group: name, type, quantity } = asRecord(entry)
    check(typeof name === 'string' && typeof type === 'string' && typeof quantity === 'number')
    const dest = byName.get(name)
    const energy = energyTypes.find((item) => item.name === type)
    check(dest && energy && !Object.hasOwn(dest.energy, type))
    check(Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 999999)
    dest.energy[energy.name] = quantity
  }
  const expected = total(records) + (data.scope === 'group' ? energyCount(groups[0]) : 0)
  check(Number.isSafeInteger(data.totalQuantity) && expected === data.totalQuantity)
  return { groups, rows: consolidate(records) }
}
