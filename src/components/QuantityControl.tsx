import { useId, useState } from 'react'
import { Modal } from './Modal'
import styles from './QuantityControl.module.css'

type Props = {
  name: string
  quantity: number
  disabled?: boolean
  onChange: (quantity: number) => void
}
type EnergyProps = {
  name: string
  inputId: string
  value: string
  onInput: (value: string) => void
  disabled?: boolean
}
const maxCopies = 999999999
export const maxEnergy = 999999

export function QuantityControl(props: Props | EnergyProps) {
  const [editing, setEditing] = useState(false)
  const { name, disabled } = props
  const energy = 'inputId' in props
  const value = energy ? Number(props.value) : props.quantity
  const max = energy ? maxEnergy : maxCopies
  const valid = Number.isSafeInteger(value) && value >= 0 && value <= max
  function change(next: number) {
    if (disabled || next < 0 || next > max || !Number.isSafeInteger(next)) return
    if (energy) props.onInput(String(next))
    else if (next || window.confirm('¿Retirar la última copia de ' + name + ' de este grupo?'))
      props.onChange(next)
  }
  return (
    <>
      <div className={styles.control} role="group" aria-label={'Cantidad de ' + name}>
        <button
          type="button"
          disabled={disabled || !valid || value <= 0}
          aria-label={'Restar una copia de ' + name}
          onClick={() => change(value - 1)}
        >
          −
        </button>
        {energy ? (
          <input
            id={props.inputId}
            type="number"
            inputMode="numeric"
            required
            min={0}
            max={max}
            step={1}
            value={props.value}
            disabled={disabled}
            onChange={(e) => props.onInput(e.currentTarget.value)}
          />
        ) : (
          <button
            className={styles.number}
            type="button"
            disabled={disabled}
            title="Ajustar cantidad"
            aria-label={'Ajustar cantidad de ' + name + ', ' + value}
            onClick={() => setEditing(true)}
          >
            {value}
          </button>
        )}
        <button
          type="button"
          disabled={disabled || !valid || value >= max}
          aria-label={'Sumar una copia de ' + name}
          onClick={() => change(value + 1)}
        >
          +
        </button>
      </div>
      {editing && !energy && <ExactQuantity {...props} onClose={() => setEditing(false)} />}
    </>
  )
}

function ExactQuantity({
  name,
  quantity,
  onChange,
  onClose,
  disabled,
}: Props & { onClose: () => void }) {
  const id = useId()
  return (
    <Modal title="Ajustar cantidad" onCancel={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const finalQuantity = Number(new FormData(event.currentTarget).get('quantity'))
          if (
            disabled ||
            !Number.isSafeInteger(finalQuantity) ||
            finalQuantity < 0 ||
            finalQuantity > maxCopies
          )
            return
          if (
            finalQuantity === 0 &&
            !window.confirm('¿Retirar todas las copias de ' + name + ' de este grupo?')
          )
            return
          onChange(finalQuantity)
          onClose()
        }}
      >
        <strong>{name}</strong>
        <label htmlFor={id}>Cantidad final en este grupo (0 para retirar)</label>
        <input
          id={id}
          data-initial
          name="quantity"
          type="number"
          inputMode="numeric"
          required
          min={0}
          max={maxCopies}
          defaultValue={quantity}
        />
        <footer>
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <button disabled={disabled} type="submit">
            Guardar
          </button>
        </footer>
      </form>
    </Modal>
  )
}
