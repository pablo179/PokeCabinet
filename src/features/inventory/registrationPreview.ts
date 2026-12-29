import { total, type Inventory } from './model.ts'

export function registrationPreview(
  inventory: Inventory,
  key: string,
  destination: string,
  increment: number,
) {
  const matches = inventory.rows.filter((row) => row.key === key)
  if (!matches.length) return null

  const names = new Map(inventory.groups.map((group) => [group.id, group.name]))
  const previous = total(matches)
  return {
    name: matches[0].name || matches[0].number,
    locations: matches.map((row) => ({ id: row.group, name: names.get(row.group), qty: row.qty })),
    destination: names.get(destination),
    previous,
    increment,
    next: previous + increment,
  }
}
