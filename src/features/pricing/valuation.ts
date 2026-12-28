import { total, type Row, type Inventory } from '../inventory/model.ts'

export interface Valuation {
  cents: number
  priced: number
  total: number
  rev: number
}
export type PriceLookup = (key: string) => { cents: number } | undefined

export function readValue(meta: unknown): Valuation | null {
  if (!meta || typeof meta !== 'object' || !('groups' in meta)) return null
  const value = (meta.groups as { _valuation?: Valuation } | undefined)?._valuation
  if (!value) return null
  const { cents, priced, total, rev } = value
  if (
    ![cents, priced, total, rev].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    priced > total
  )
    return null
  return { cents, priced, total, rev }
}

export function valuation(items: readonly Row[], rev: number, priceFor: PriceLookup): Valuation {
  let cents = 0,
    priced = 0
  for (const row of items) {
    const price = priceFor(row.key)
    if (price) {
      cents += price.cents * row.qty
      priced += row.qty
    }
  }
  if (!Number.isSafeInteger(cents)) throw Error('Valoración fuera de rango')
  return { cents, priced, total: total(items), rev }
}

export function unitForChange(
  old: Valuation | null,
  previous: Inventory,
  key: string,
  priceFor: PriceLookup,
) {
  // Solo se puede deducir un precio unitario del total si todas las copias son de la misma impresión.
  if (
    old?.rev === previous.rev &&
    old.priced > 0 &&
    old.priced === old.total &&
    previous.rows.every((row) => row.key === key) &&
    old.cents % old.total === 0
  )
    return old.cents / old.total
  return priceFor(key)?.cents
}

export function revisedValue(
  old: Valuation | null,
  previous: Inventory,
  next: Inventory,
  priceFor: PriceLookup,
) {
  const value = valuation(next.rows, next.rev + 1, priceFor)
  if (!old || !value.total) return value
  const delta = new Map<string, number>()
  for (const row of previous.rows) delta.set(row.key, (delta.get(row.key) ?? 0) - row.qty)
  for (const row of next.rows) delta.set(row.key, (delta.get(row.key) ?? 0) + row.qty)
  const changes = [...delta].filter(([, qty]) => qty)
  if (!changes.length) return old.rev === previous.rev ? { ...old, rev: value.rev } : old
  if (old.rev === previous.rev && old.priced === old.total) {
    let cents = old.cents
    for (const [key, qty] of changes) {
      const unit = unitForChange(old, previous, key, priceFor)
      if (!unit) return value.priced === value.total ? value : old
      cents += unit * qty
    }
    if (cents > 0 && Number.isSafeInteger(cents)) return { ...value, cents, priced: value.total }
  }
  return value.priced >= Math.min(old.priced, value.total) ? value : old
}

export function shouldSync(value: Valuation, old: Valuation | null, refresh: boolean) {
  if (!value.total || !value.priced) return false
  if (!old) return true
  if (value.priced < Math.min(old.priced, value.total)) return false
  return (
    old.rev !== value.rev || value.priced !== old.priced || (refresh && old.cents !== value.cents)
  )
}

export function sameValue(a: Valuation | null, b: Valuation | null) {
  return (
    a?.rev === b?.rev && a?.total === b?.total && a?.priced === b?.priced && a?.cents === b?.cents
  )
}
