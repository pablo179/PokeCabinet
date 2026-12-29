import { norm } from '../features/inventory/model.ts'
import type { createCatalog } from './catalog.ts'

type Source = ReturnType<typeof createCatalog>
export type RegistrationCatalog = Source & {
  remember: (key: string, card: Record<string, unknown>) => string
}

type FoundCard = {
  card: Record<string, unknown>
  name: string
  expansion: string
  printed: string
  image: string | null
}
type SetInfo = { name?: string; cardCount?: { official?: number } }
export async function lookupPrinting(
  source: Source,
  code: string,
  printed: string,
  signal: AbortSignal,
): Promise<FoundCard | { message: string }> {
  const [local, denominator] = printed.split('/')
  const query = 'sets?abbreviation.official=' + encodeURIComponent('eq:' + code)
  let matches = await source.catalog('es-mx/' + query, signal)
  signal.throwIfAborted()
  if (!Array.isArray(matches) || !matches.length)
    matches = await source.catalog('en/' + query, signal)
  signal.throwIfAborted()
  const sets = Array.isArray(matches) ? matches : []
  const choices =
    sets.length > 1 && denominator
      ? sets.filter((set) => (set as SetInfo).cardCount?.official === Number(denominator))
      : sets
  if (choices.length !== 1 || typeof choices[0].id !== 'string')
    return {
      message: 'No se identificó la expansión. Revisa el código o registra la carta manualmente.',
    }
  const card: Record<string, unknown> | null = await source.cardDetails(
    choices[0].id,
    local,
    signal,
  )
  signal.throwIfAborted()
  if (
    !card ||
    Array.isArray(card) ||
    typeof card.name !== 'string' ||
    !card.name ||
    typeof card.localId !== 'string' ||
    norm(card.localId).replace(/^0+/, '') !== local.replace(/^0+/, '')
  ) {
    return { message: 'Sin coincidencia en el catálogo. Puedes completar la carta manualmente.' }
  }
  const set = card.set as SetInfo | undefined
  const official = set?.cardCount?.official
  if (denominator && official && Number(denominator) !== official) {
    return {
      message:
        'Revisa el número. TCGdex indica ' +
        card.localId +
        '/' +
        official +
        ' para ' +
        card.name +
        '.',
    }
  }
  return {
    card,
    name: card.name,
    expansion: typeof set?.name === 'string' ? set.name : '',
    printed: code + ' ' + card.localId + (official ? '/' + official : ''),
    image:
      typeof card.image === 'string' && card.image.startsWith('https://assets.tcgdex.net/')
        ? card.image + '/low.webp'
        : null,
  }
}
