import { energyTypes, type Energies, type EnergyType } from './energyTypes'
import styles from './EnergySummary.module.css'

export function EnergySummary({
  energy,
  onEdit,
}: {
  energy: Energies
  onEdit: (type: EnergyType) => void
}) {
  const entries = energyTypes.filter(({ name }) => (energy[name] ?? 0) > 0)
  if (!entries.length) return null
  return (
    <section className={styles.summary}>
      <h3>Energías básicas</h3>
      <div>
        {entries.map(({ name, icon }) => (
          <button
            key={name}
            onClick={() => onEdit(name)}
            aria-label={'Ajustar energía ' + name + ', ' + energy[name]}
          >
            <img src={icon} alt="" width="28" height="28" />
            {name} {energy[name]}
          </button>
        ))}
      </div>
    </section>
  )
}
