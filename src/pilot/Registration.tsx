import { useRef, useState, type FormEvent } from 'react'
import { registrationPreview } from '../features/inventory/registrationPreview'
import { registrationRow } from '../features/inventory/registration'
import { norm, type Inventory, type Row, type Group } from '../features/inventory/model'
import { PrintingFields } from './PrintingFields'
import { RegistrationLookup } from './RegistrationLookup'
import type { RegistrationCatalog } from '../services/registrationLookup'
import { DestinationPanel } from './DestinationPanel'
import type { CardActions } from './Cards'

type Props = {
  actions: CardActions
  source: RegistrationCatalog
  state: Inventory
  destination?: string
  onNewGroup: (select: (id: string) => void) => void
  onCancel: () => void
  onSubmit: (row: Row, saved: () => void) => void
}

export function Registration({
  state,
  destination,
  actions,
  onNewGroup,
  onSubmit,
  ...rest
}: Props) {
  const [target, setTarget] = useState(destination)
  const selected = state.groups.find((group) => group.id === target) ?? state.groups[0]
  const [version, reset] = useState(0)
  const items = state.rows.filter((row) => row.group === selected.id)
  return (
    <div className="entryLayout">
      <DestinationPanel key={selected.id} group={selected} items={items} actions={actions} />
      <RegistrationForm
        {...rest}
        key={version}
        state={state}
        selected={selected}
        onSelect={setTarget}
        onNew={() => onNewGroup(setTarget)}
        onSubmit={(row) => onSubmit(row, () => reset((v) => v + 1))}
        focusNumber={version > 0}
      />
    </div>
  )
}

type FormProps = Pick<Props, 'state' | 'source' | 'onCancel'> & {
  selected: Group
  onSelect: (id: string) => void
  onNew: () => void
  onSubmit: (row: Row) => void
  focusNumber: boolean
}
function RegistrationForm({
  state,
  selected,
  source,
  onSelect,
  onNew,
  onCancel,
  onSubmit,
  focusNumber,
}: FormProps) {
  const qty = useRef<HTMLInputElement>(null)
  const [quantity, setQuantity] = useState(1)
  const [code, setCode] = useState(state.prefs.code ?? '')
  const [number, setNumber] = useState('')
  const [manualName, setManualName] = useState<string | null>(null)
  const [automaticName, setAutomaticName] = useState('')
  function changeSet(value: string) {
    if (norm(value) !== norm(code)) setAutomaticName('')
    setCode(value)
  }
  const row = registrationRow(code, number, manualName ?? automaticName, selected.id, quantity)
  const preview = registrationPreview(state, row.key, row.group, row.qty)

  function readQuantity() {
    const input = qty.current
    if (!input) return
    setQuantity(input.validity.valid ? input.valueAsNumber : 0)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parts = row.number.split('/')
    if (!row.code || parts.length > 2 || parts.some((part) => !part)) {
      return alert('Revisa la expansión y el número impreso.')
    }
    onSubmit(row)
  }
  return (
    <form className="box" id="entry" onSubmit={submit}>
      <div className="row">
        <h1 style={{ margin: '0' }}>Agregar carta</h1>
        <button type="button" id="return" onClick={onCancel}>
          <svg
            aria-hidden="true"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
          Volver
        </button>
      </div>
      <div className="row">
        <label style={{ flex: '1' }}>
          Grupo de destino
          <select
            id="dest"
            value={selected?.id ?? ''}
            onChange={(e) => onSelect(e.currentTarget.value)}
          >
            {state.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" id="new" onClick={onNew} style={{ alignSelf: 'end' }}>
          ＋ Grupo
        </button>
      </div>
      <PrintingFields
        code={code}
        changeSet={changeSet}
        onNumber={(printed) => {
          setNumber(printed)
          setAutomaticName('')
        }}
        focusNumber={focusNumber}
      />
      <small>Escribe 076 o 076132. La barra se añade sola.</small>
      {row.code && row.number.split('/')[0] ? (
        <RegistrationLookup
          key={JSON.stringify([row.code, row.number])}
          code={row.code}
          printed={row.number}
          source={source}
          onName={setAutomaticName}
        />
      ) : (
        <small id="lookup" role="status" />
      )}
      <label>
        Nombre (opcional)
        <input
          id="name"
          value={manualName ?? automaticName}
          onChange={(event) => setManualName(event.currentTarget.value)}
          maxLength={100}
          placeholder="Riolu"
        />
      </label>

      <label htmlFor="qty">Cantidad</label>
      <div className="stepper">
        <button
          type="button"
          id="less"
          onClick={() => {
            qty.current!.stepDown()
            readQuantity()
          }}
          aria-label="Restar una copia"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          required
          min="1"
          max="999999"
          defaultValue="1"
          id="qty"
          ref={qty}
          onInput={readQuantity}
        />
        <button
          type="button"
          id="more"
          onClick={() => {
            qty.current!.stepUp()
            readQuantity()
          }}
          aria-label="Sumar una copia"
        >
          +
        </button>
      </div>
      <div role="status" id="warning">
        {preview && (
          <div className="notice">
            <b>Ya registrada · {preview.name}</b>
            <br />
            {preview.locations.map((location) => location.name + ' ' + location.qty).join(' · ')}
            <br />
            Total de esta carta: {preview.previous} → {preview.next}
            <br />
            Se sumarán {preview.increment} en {preview.destination}.
          </div>
        )}
      </div>
      <button className="primary" id="submit">
        {preview
          ? `Sumar ${preview.increment} carta${preview.increment === 1 ? '' : 's'}`
          : 'Guardar carta'}
      </button>
    </form>
  )
}
