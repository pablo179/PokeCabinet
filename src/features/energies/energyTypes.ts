export const energyTypes = [
  { name: 'Planta', icon: '/poke-assets/energy-grass.svg' },
  { name: 'Fuego', icon: '/poke-assets/energy-fire.svg' },
  { name: 'Agua', icon: '/poke-assets/energy-water.svg' },
  { name: 'Rayo', icon: '/poke-assets/energy-lightning.svg' },
  { name: 'Psíquica', icon: '/poke-assets/energy-psychic.svg' },
  { name: 'Lucha', icon: '/poke-assets/energy-fighting.svg' },
  { name: 'Oscura', icon: '/poke-assets/energy-dark.svg' },
  { name: 'Metálica', icon: '/poke-assets/energy-metal.svg' },
] as const

export type EnergyType = (typeof energyTypes)[number]['name']
export type Energies = Partial<Record<EnergyType, number>>

export function energyCount(energy: Energies) {
  return energyTypes.reduce((sum, { name }) => sum + (energy[name] ?? 0), 0)
}
