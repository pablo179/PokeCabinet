import {
  energyCount,
  groupSettings,
  norm,
  total,
  type Group,
  type Row,
} from '../inventory/model.ts'
import { classifyDeckCard, deckHeadings, type CardMetadata } from './classifyDeckCard.ts'

type Format = Extract<Group, { kind: 'official' }>['format']
type DeckRow = Pick<Row, 'key' | 'code' | 'number' | 'qty'> & { name?: string }
type Reprint = { complete?: boolean; candidates?: string[]; equivalent?: string }

interface CachedCard extends CardMetadata {
  id: string
  name: string
  language: string
  checkedAt?: string
  flags?: string[]
  regulationMark?: string
  reprints?: Partial<Record<Format, Reprint>>
}

// El servicio distingue la falta de datos de una búsqueda de reimpresiones completa.
// Consultar fichas y determinar equivalencias queda fuera del cálculo del informe.
interface AnalysisDependencies {
  read: (key: string) => CachedCard | undefined
  eligibility: (
    card: CachedCard | undefined,
    format: Format,
  ) => 'in' | 'out' | 'unknown' | 'conflict'
  bannedPrint: (row: DeckRow, format: Format) => boolean
  deckFormats: Readonly<Record<Format, string>>
  count: (quantity: number) => string
  rulesDate: string
}

type Check = { rule: string; status: 'ok' | 'error' | 'warning'; message: string }
type Copies = Map<string, { label: string; qty: number }>

// Lee la ficha actual por clave en cada análisis. La caché y las consultas son del servicio.
export function analyze(
  group: Group,
  items: readonly DeckRow[],
  dependencies: AnalysisDependencies,
) {
  const { read, eligibility, bannedPrint, deckFormats, count, rulesDate } = dependencies
  const settings = groupSettings(group)
  const { kind } = settings
  const format = kind === 'official' ? settings.format : undefined
  const values = deckHeadings.map(() => 0),
    basicEnergy = energyCount(group)
  values[9] = basicEnergy
  const size = total(items) + basicEnergy
  const copies: Copies = new Map(),
    prisms: Copies = new Map()
  const checks: Check[] = [],
    unresolved: string[] = [],
    unknownNames: string[] = [],
    sources: (string | undefined)[] = []
  const aces: DeckRow[] = [],
    radiants: DeckRow[] = [],
    banned: string[] = [],
    rotation: string[] = [],
    review: string[] = [],
    matches: string[] = [],
    unknownStage: string[] = []
  function result(rule: string, status: Check['status'], message: string) {
    checks.push({ rule, status, message })
  }
  function collect(map: Copies, key: string, label: string, qty: number) {
    const record = map.get(key) || { label, qty: 0 }
    record.qty += qty
    map.set(key, record)
  }
  for (const row of items) {
    const card = read(row.key),
      label = [row.name || card?.name, row.code, row.number].filter(Boolean).join(' ')
    const bucket = classifyDeckCard(card)
    values[bucket] += row.qty
    if (!card || bucket === 11 || card.language !== 'en') unresolved.push(label)
    if (!card || (card.category === 'Pokemon' && !card.stage)) unknownStage.push(label)
    if (card) sources.push(card.checkedAt)
    const displayName = row.name || card?.name || ''
    const name = norm(card?.name || displayName)
    if (!name) unknownNames.push(label)
    else if (bucket !== 9) collect(copies, name, displayName, row.qty)
    if (card?.flags?.includes('ACE SPEC')) aces.push(row)
    if (card?.flags?.includes('Radiant')) radiants.push(row)
    if (card?.flags?.includes('Prism Star')) collect(prisms, name, displayName, row.qty)
    if (!format) continue
    if (bannedPrint(row, format)) {
      banned.push(label)
      continue
    }
    if (bucket === 9) continue
    const eligible = eligibility(card, format)
    if (eligible === 'in') continue
    if (!card || eligible === 'unknown' || eligible === 'conflict') {
      review.push(
        label +
          ' · ' +
          (eligible === 'conflict'
            ? 'Datos de regulación contradictorios'
            : 'Legalidad sin confirmar'),
      )
      continue
    }
    const reprint = card.reprints?.[format]
    if (reprint?.equivalent) {
      matches.push(label + ' → ' + reprint.equivalent)
    } else if (reprint?.candidates?.length) {
      review.push(
        label +
          ' · Posible reimpresión: ' +
          reprint.candidates.join(', ') +
          '. Compara el texto y las erratas.',
      )
    } else if (
      reprint?.complete &&
      format === 'standard' &&
      /^[A-G]$/.test(card.regulationMark || '')
    ) {
      rotation.push(
        label +
          ' · Marca ' +
          card.regulationMark +
          ' fuera de rotación. Sin reimpresión vigente localizada.',
      )
    } else if (
      reprint?.complete &&
      format === 'expanded' &&
      /^(base|gym|neo|ecard|ex\d|dp\d|pl\d|hgss|col1)/i.test(card.id)
    ) {
      rotation.push(label + ' · Anterior a Blanco y Negro. Sin reimpresión localizada.')
    } else
      review.push(
        label +
          ' · TCGdex indica que esta impresión no es legal. Revisa reimpresiones y excepciones.',
      )
  }
  const remaining = Math.abs(60 - size)
  result(
    'Tamaño',
    size === 60 ? 'ok' : 'error',
    size +
      '/60' +
      (remaining
        ? ' · ' +
          (size < 60
            ? remaining === 1
              ? 'Falta '
              : 'Faltan '
            : remaining === 1
              ? 'Sobra '
              : 'Sobran ') +
          count(remaining)
        : ' · Cantidad completa'),
  )
  const excessive = [...copies.values()].filter((x) => x.qty > 4)
  result(
    'Copias por nombre',
    excessive.length ? 'error' : unknownNames.length ? 'warning' : 'ok',
    excessive.length
      ? excessive.map((x) => x.label + ' ' + x.qty).join(', ') + ' · Máximo general de 4'
      : unknownNames.length
        ? 'Hay cartas sin nombre'
        : 'Dentro del límite general de 4',
  )
  result(
    'Pokémon básico',
    values[0] ? 'ok' : unknownStage.length ? 'warning' : 'error',
    values[0]
      ? values[0] + ' en el mazo'
      : unknownStage.length
        ? 'Faltan datos para comprobar el mínimo'
        : 'Falta al menos un Pokémon básico',
  )
  for (const [rule, list] of [
    ['ACE SPEC', aces],
    ['Pokémon Radiante', radiants],
  ] as const) {
    const n = total(list)
    result(
      rule,
      n > 1 ? 'error' : unresolved.length ? 'warning' : 'ok',
      n +
        '/1' +
        (n
          ? ' · ' +
            list.map((row) => (row.name || row.code + ' ' + row.number) + ' ' + row.qty).join(', ')
          : '') +
        (n <= 1 && unresolved.length ? ' · Revisión parcial' : ''),
    )
  }
  const repeated = [...prisms.values()].filter((x) => x.qty > 1)
  result(
    'Estrella Prisma',
    repeated.length ? 'error' : unresolved.length ? 'warning' : 'ok',
    repeated.length
      ? repeated.map((x) => x.label + ' ' + x.qty).join(', ') + ' · Máximo de 1 por nombre'
      : unresolved.length
        ? 'Revisión parcial'
        : 'Máximo de 1 por nombre',
  )
  if (format) {
    const title = deckFormats[format]
    result(
      'Prohibiciones',
      banned.length ? 'error' : 'ok',
      banned.length
        ? 'Prohibida en ' + title + ': ' + banned.join(', ')
        : 'Sin coincidencias en la lista de ' + title,
    )
    for (const line of rotation) result(title, 'error', line)
    for (const line of review) result(title, 'warning', line)
    for (const line of matches)
      result(
        'Reimpresión',
        'warning',
        line + ' · Mismo nombre y efecto en inglés. Confirma la equivalencia.',
      )
    if (!banned.length && !rotation.length && !review.length && !matches.length)
      result(title, 'ok', 'Sin otras incidencias detectadas')
  }
  if (unresolved.length) result('Datos incompletos', 'warning', unresolved.join(', '))
  const errors = checks.filter((c) => c.status === 'error').length,
    warnings = checks.filter((c) => c.status === 'warning').length
  return {
    group: group.name,
    kind,
    format,
    total: size,
    composition: Object.fromEntries(deckHeadings.map((h, i) => [h, values[i]])),
    rulesDate,
    oldestLookup: sources.sort()[0] || null,
    errors,
    warnings,
    checks,
  }
}
