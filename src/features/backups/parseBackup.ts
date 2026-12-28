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

export type BackupErrorCode =
  | 'INVALID_JSON'
  | 'UNSUPPORTED_FORMAT'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_GROUP'
  | 'INVALID_CARD'
  | 'INVALID_LOCATION'
  | 'INVALID_ENERGY'
  | 'DUPLICATE_GROUP'
  | 'DUPLICATE_CARD'
  | 'DUPLICATE_LOCATION'
  | 'DUPLICATE_SETTINGS'
  | 'DUPLICATE_ENERGY'
  | 'INVALID_QUANTITY'
  | 'CARD_QUANTITY_MISMATCH'
  | 'TOTAL_MISMATCH'

export class BackupValidationError extends Error {
  readonly code: BackupErrorCode

  constructor(code: BackupErrorCode) {
    super(code)
    this.name = 'BackupValidationError'
    this.code = code
  }
}

function check(ok: unknown, code: BackupErrorCode): asserts ok {
  if (!ok) throw new BackupValidationError(code)
}

function asRecord(value: unknown, code: BackupErrorCode): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value), code)
  return value as Record<string, unknown>
}

function valid(s: unknown, max: number, optional = false): s is string {
  return typeof s === 'string' && s.length <= max && s.trim() === s && (optional || s.length > 0)
}

function validNumber(n: unknown): n is string {
  return valid(n, 72) && /^[^\s/]+(?:\/[^\s/]+)?$/.test(n) && norm(n) === n
}

export function parseBackupJSON(text: string) {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    if (error instanceof SyntaxError) throw new BackupValidationError('INVALID_JSON')
    throw error
  }
  return validateBackup(data)
}

export function parseBackup(input: unknown) {
  const { groups, rows } = validateBackup(input)
  return { groups, rows }
}

function validateBackup(input: unknown) {
  const data = asRecord(input, 'UNSUPPORTED_FORMAT')
  check(
    typeof data.format === 'string' && ['PokéCabinet', 'Cartadex'].includes(data.format),
    'UNSUPPORTED_FORMAT',
  )
  check(data.version === 2, 'UNSUPPORTED_VERSION')
  check(data.scope === 'group' || data.scope === 'inventory', 'UNSUPPORTED_FORMAT')
  check(
    Array.isArray(data.groups) && (data.scope !== 'group' || data.groups.length === 1),
    'INVALID_GROUP',
  )
  check(Array.isArray(data.cards), 'INVALID_CARD')
  const ids = new Map<string, string>(),
    names = new Set<string>(),
    keys = new Set<string>(),
    records: Row[] = []
  for (const name of data.groups) {
    check(valid(name, 60), 'INVALID_GROUP')
    check(!names.has(norm(name)), 'DUPLICATE_GROUP')
    names.add(norm(name))
    ids.set(name, crypto.randomUUID())
  }
  for (const card of data.cards) {
    const { name, expansion: code, number, locations, quantity } = asRecord(card, 'INVALID_CARD')
    check(
      valid(name, 100, true) && valid(code, 72) && norm(code) === code && validNumber(number),
      'INVALID_CARD',
    )
    const key = cardKey(code, number)
    check(!keys.has(key), 'DUPLICATE_CARD')
    keys.add(key)
    check(Array.isArray(locations) && locations.length > 0, 'INVALID_LOCATION')
    let sum = 0
    const used = new Set<string>()
    for (const location of locations) {
      const { quantity: qty, number: local, group } = asRecord(location, 'INVALID_LOCATION')
      const printed = local === undefined ? number : local
      check(
        typeof group === 'string' &&
          ids.has(group) &&
          validNumber(printed) &&
          cardKey(code, printed) === key,
        'INVALID_LOCATION',
      )
      check(!used.has(group), 'DUPLICATE_LOCATION')
      check(typeof qty === 'number' && Number.isSafeInteger(qty) && qty > 0, 'INVALID_QUANTITY')
      used.add(group)
      sum += qty
      records.push({ name, code, number: printed, key, qty, group: ids.get(group)! })
    }
    check(Number.isSafeInteger(quantity), 'INVALID_QUANTITY')
    check(quantity === sum, 'CARD_QUANTITY_MISMATCH')
  }
  const groups: Group[] = [...ids].map(([name, id]) => ({
    name,
    id,
    energy: {},
    kind: 'collection',
  }))
  const byName = new Map(groups.map((g) => [g.name, g]))
  if (data.groupSettings !== undefined) {
    check(Array.isArray(data.groupSettings), 'INVALID_GROUP')
    const seen = new Set<string>()
    for (const setting of data.groupSettings) {
      const config = asRecord(setting, 'INVALID_GROUP')
      check(typeof config.group === 'string' && byName.has(config.group), 'INVALID_GROUP')
      check(!seen.has(config.group), 'DUPLICATE_SETTINGS')
      check(
        typeof config.kind === 'string' &&
          ['official', 'collection', 'casual'].includes(config.kind),
        'INVALID_GROUP',
      )
      check(
        config.format === undefined || config.format === 'standard' || config.format === 'expanded',
        'INVALID_GROUP',
      )
      Object.assign(byName.get(config.group)!, groupSettings(config))
      seen.add(config.group)
    }
    check(seen.size === groups.length, 'INVALID_GROUP')
  }
  const entries = data.basicEnergies === undefined ? [] : data.basicEnergies
  check(Array.isArray(entries), 'INVALID_ENERGY')
  for (const entry of entries) {
    const { group: name, type, quantity } = asRecord(entry, 'INVALID_ENERGY')
    check(typeof name === 'string' && typeof type === 'string', 'INVALID_ENERGY')
    const dest = byName.get(name)
    const energy = energyTypes.find((item) => item.name === type)
    check(dest && energy, 'INVALID_ENERGY')
    check(!Object.hasOwn(dest.energy, type), 'DUPLICATE_ENERGY')
    check(
      typeof quantity === 'number' &&
        Number.isSafeInteger(quantity) &&
        quantity > 0 &&
        quantity <= 999999,
      'INVALID_QUANTITY',
    )
    dest.energy[energy.name] = quantity
  }
  const expected = total(records) + (data.scope === 'group' ? energyCount(groups[0]) : 0)
  check(Number.isSafeInteger(data.totalQuantity), 'INVALID_QUANTITY')
  check(expected === data.totalQuantity, 'TOTAL_MISMATCH')
  return {
    groups,
    rows: consolidate(records),
    scope: data.scope,
    totalQuantity: data.totalQuantity,
  }
}
