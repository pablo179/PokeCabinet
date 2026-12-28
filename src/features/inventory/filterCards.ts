import { norm, type Row, type Location } from './model.ts'

export type CardWithLocations = Row & { locations?: Location[] }
export type SearchOptions = { query?: string; code?: string; order?: string }
const compare = new Intl.Collator('es', { numeric: true, sensitivity: 'base' }).compare

export function expansions(data: readonly Row[]) {
  return [...new Set(data.map((r) => r.code))].sort(compare)
}

export function visibleCards(
  data: readonly CardWithLocations[],
  { code, order = 'name', query = '' }: SearchOptions,
) {
  const search = norm(query)
  const direction = order.startsWith('-') ? -1 : 1
  const byNumber = (a: Row, b: Row) => compare(a.number.split('/')[0], b.number.split('/')[0])
  const byName = (a: Row, b: Row) => compare(a.name || a.code, b.name || b.code)
  // El índice corresponde al conjunto original, incluso tras filtrar y ordenar.
  return data
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        (!code || r.code === code) &&
        norm(
          [r.name, r.code, r.number, ...(r.locations ?? []).map((l) => l.name)].join(' '),
        ).includes(search),
    )
    .sort(({ r: a }, { r: b }) => {
      if (order.endsWith('modified')) {
        if (Boolean(a.modified) !== Boolean(b.modified)) return a.modified ? -1 : 1
        if (a.modified && b.modified && a.modified !== b.modified)
          return direction * (a.modified - b.modified)
      }
      const diff = order.endsWith('qty')
        ? a.qty - b.qty
        : order.endsWith('number')
          ? byNumber(a, b)
          : byName(a, b)
      return direction * diff || byName(a, b) || byNumber(a, b) || compare(a.code, b.code)
    })
}
