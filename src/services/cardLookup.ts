import type { Catalog, CatalogCard } from './catalog.ts'

export type CardLookupCatalog = Pick<Catalog, 'name' | 'findPrinting'> & {
  remember: (key: string, card: CatalogCard) => string
}

type FoundCard = {
  card: CatalogCard
  name: string
  expansion: string
  printed: string
  image: string | null
}
export async function lookupPrinting(
  source: Pick<Catalog, 'name' | 'findPrinting'>,
  code: string,
  printed: string,
  signal: AbortSignal,
): Promise<FoundCard | { message: string }> {
  const [, denominator] = printed.split('/')
  const result = await source.findPrinting({ code, number: printed }, signal, 'registration')
  if (result.error === 'set')
    return {
      message: 'No se identificó la expansión. Revisa el código o registra la carta manualmente.',
    }
  if (result.error === 'card') {
    return { message: 'Sin coincidencia en el catálogo. Puedes completar la carta manualmente.' }
  }
  const { card } = result
  const { official } = card
  if (denominator && official && Number(denominator) !== official) {
    return {
      message:
        'Revisa el número. ' +
        source.name +
        ' indica ' +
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
    expansion: card.expansion,
    printed: code + ' ' + card.localId + (official ? '/' + official : ''),
    image: card.thumbnail,
  }
}
