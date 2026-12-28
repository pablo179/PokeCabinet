import { merge, rowId, type Row, type Inventory } from './model.ts'

export function setQuantity(inventory: Inventory, item: Row, quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 0) throw Error('Cantidad inválida')
  const row = inventory.rows.find((r) => rowId(r) === rowId(item))
  if (!row || row.qty !== item.qty) throw Error('stale')
  return {
    ...inventory,
    rows: inventory.rows
      .map((r) => (r === row ? { ...r, qty: quantity } : r))
      .filter((r) => r.qty > 0),
  }
}

export function transfer(inventory: Inventory, moves: readonly Row[], destination: string) {
  if (!inventory.groups.some((g) => g.id === destination)) throw Error('Destino inválido')
  const sources = new Map(inventory.rows.map((r) => [rowId(r), r]))
  const amounts = new Map<string, number>()
  for (const row of moves) {
    const id = rowId(row)
    const source = sources.get(id)
    if (
      !source ||
      source.group === destination ||
      amounts.has(id) ||
      !Number.isSafeInteger(row.qty) ||
      row.qty <= 0 ||
      row.qty > source.qty
    )
      throw Error('Movimiento inválido')
    amounts.set(id, row.qty)
  }
  let rows = inventory.rows
    .map((row) => ({ ...row, qty: row.qty - (amounts.get(rowId(row)) ?? 0) }))
    .filter((row) => row.qty > 0)
  for (const row of moves)
    rows = merge(rows, { ...sources.get(rowId(row))!, group: destination, qty: row.qty })
  return { ...inventory, rows }
}

export function removeGroup(inventory: Inventory, id: string, destination?: string) {
  const items = inventory.rows.filter((r) => r.group === id)
  const next = items.length ? transfer(inventory, items, destination ?? '') : inventory
  return { ...next, groups: next.groups.filter((g) => g.id !== id) }
}
