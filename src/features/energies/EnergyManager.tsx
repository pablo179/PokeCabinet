import { useId, useState } from 'react'
import { Modal } from '../../components/Modal'
import { QuantityControl, maxEnergy } from '../../components/QuantityControl'
import { energyTypes, type Energies, type EnergyType } from './energyTypes'
import styles from './EnergyManager.module.css'

type Props = {
  energy: Energies
  cards: number
  editing?: EnergyType
  onSave: (energy: Energies) => void
  onCancel: () => void
}

export function EnergyManager({ energy, cards, editing, onSave, onCancel }: Props) {
  const id = useId()
  const [draft, setDraft] = useState(() => energyTypes.map(({ name }) => String(energy[name] ?? 0)))
  const valid = draft.every(
    (value) =>
      value !== '' &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) >= 0 &&
      Number(value) <= maxEnergy,
  )
  const changed = energyTypes.some(({ name }, i) => Number(draft[i]) !== (energy[name] ?? 0))
  const total = draft.reduce((sum, value) => sum + Number(value), 0)

  function save() {
    if (!valid || !changed) return
    const result: Energies = {}
    energyTypes.forEach(({ name }, i) => {
      const quantity = Number(draft[i])
      if (quantity > 0) result[name] = quantity
    })
    onSave(result)
  }

  return (
    <Modal wide title="Energías básicas" onCancel={onCancel}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <div className={styles.rows}>
          {energyTypes.map(({ name, icon }, i) => (
            <div className={styles.row} key={name}>
              <label data-initial={editing === name ? true : undefined} htmlFor={id + i}>
                <img width="28" height="28" alt="" src={icon} />
                {name}
              </label>
              <QuantityControl
                name={name}
                inputId={id + i}
                max={maxEnergy}
                value={draft[i]}
                onInput={(value) =>
                  setDraft((old) => old.map((n, index) => (index === i ? value : n)))
                }
              />
            </div>
          ))}
        </div>
        <output className={styles.total} aria-live="polite">
          {valid
            ? total +
              (total === 1 ? ' energía básica' : ' energías básicas') +
              ' · Total del grupo: ' +
              (cards + total) +
              (cards + total === 1 ? ' carta' : ' cartas')
            : 'Usa cantidades enteras entre 0 y 999999.'}
        </output>
        <small>
          Usa 0 para retirar un tipo. Registra las energías especiales en «Agregar carta».
        </small>
        <footer>
          <button data-initial={!editing ? true : undefined} type="button" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" disabled={!valid || !changed}>
            Guardar
          </button>
        </footer>
      </form>
    </Modal>
  )
}
