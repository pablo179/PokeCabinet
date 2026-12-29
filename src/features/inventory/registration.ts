import { norm, cardKey, type Row } from './model.ts'

export function printedNumber(value: string, cursor: number, deleting: boolean) {
  if (deleting || !/^\d{4,6}$/.test(value)) return { value, cursor }
  return {
    value: value.slice(0, 3) + '/' + value.slice(3),
    cursor: cursor > 3 ? cursor + 1 : cursor,
  }
}

export function registrationRow(
  code: string,
  number: string,
  name: string,
  group: string,
  qty: number,
): Row {
  const set = norm(code)
  const printed = norm(number).replace(/\s/g, '')
  return { code: set, number: printed, key: cardKey(set, printed), name: name.trim(), group, qty }
}
