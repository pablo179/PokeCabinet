interface PrintingDetails {
  id: string
  name: string
  category: string
  rarity?: string
  set: { id: string }
  localId: string | number
}

const vintageAce: Readonly<Record<string, readonly number[]>> = {
  bw7: [137, 138, 139, 140],
  bw8: [128, 129, 130],
  bw9: [107, 108],
  bw10: [92, 93, 94, 95],
}

// El orden de las marcas también interviene al comparar posibles reimpresiones.
export function specialFlags(card: PrintingDetails): string[] {
  const { id, name, category, rarity = '' } = card
  const flags: string[] = []
  if (/ace spec/i.test(rarity) || vintageAce[card.set.id]?.includes(Number(card.localId)))
    flags.push('ACE SPEC')
  if (
    /radiant rare/i.test(rarity) ||
    (/^Radiant /i.test(name) &&
      category === 'Pokemon' &&
      /rare/i.test(rarity) &&
      /^(swsh|swshp)/.test(id))
  )
    flags.push('Radiant')
  if (/[◇♢]/.test(name) || /prism star/i.test(rarity)) flags.push('Prism Star')
  return flags
}
