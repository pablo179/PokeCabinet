// El orden también se usa en la composición exportada a JSON.
export const deckHeadings = [
  'Pokémon básicos',
  'Pokémon Fase 1',
  'Pokémon Fase 2',
  'Otros Pokémon',
  'Objetos',
  'Partidarios',
  'Herramientas',
  'Estadios',
  'Otros Entrenadores',
  'Energías básicas',
  'Energías especiales',
  'Sin clasificar',
] as const

export type CardMetadata = {
  category?: string
  stage?: string
  trainerType?: string
  energyType?: string
}

const stages: Record<string, number> = { Basic: 0, Stage1: 1, Stage2: 2 }
const trainers: Record<string, number> = { Item: 4, Supporter: 5, Tool: 6, Stadium: 7 }

// Una ficha incompleta no permite deducir la fase de un Pokémon.
export function classifyDeckCard(card?: CardMetadata | null): number {
  switch (card?.category) {
    case 'Pokemon':
      if (!card.stage) return 11
      return stages[card.stage] ?? 3
    case 'Trainer':
      return trainers[card.trainerType ?? ''] ?? 8
    case 'Energy':
      if (card.energyType === 'Basic') return 9
      if (card.energyType === 'Special') return 10
      return 11
    default:
      return 11
  }
}
