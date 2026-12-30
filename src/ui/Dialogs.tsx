import { useState } from 'react'
import { visibleCards } from '../features/inventory/filterCards'
import { QuantityControl } from '../components/QuantityControl'
import { energyCount, type Row, type Group } from '../features/inventory/model'

const hints = {
  collection: 'Para cajas y carpetas, sin límite de cartas.',
  official: '60 cartas, copias, Pokémon básico, reglas especiales y legalidad del formato.',
  casual: '60 cartas, copias, Pokémon básico y reglas especiales. Sin rotación ni prohibiciones.',
}
type Buttons = { cancel: () => void; submit: () => void }
export function Editor({
  group,
  submit,
  cancel,
  remove,
}: { group?: Group; remove: () => void } & Buttons) {
  const [kind, setKind] = useState(group?.kind ?? 'collection')
  const official = kind === 'official'
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <h2>{group ? 'Editar grupo' : 'Crear grupo'}</h2>
        <label>
          Nombre del grupo
          <input
            id="title"
            maxLength={60}
            required
            autoFocus
            defaultValue={group?.name ?? ''}
            placeholder="Ej. Carpeta azul"
          />
        </label>
        <label>
          Tipo de grupo
          <select
            id="kind"
            value={kind}
            onChange={(e) => setKind(e.currentTarget.value as Group['kind'])}
          >
            <option value="collection">Colección</option>
            <option value="official">Mazo oficial de juego</option>
            <option value="casual">Mazo informal de juego</option>
          </select>
        </label>
        <label id="formatField" style={{ display: official ? 'grid' : 'none' }}>
          Formato
          <select
            id="deckFormat"
            disabled={!official}
            defaultValue={group?.kind === 'official' ? group.format : 'standard'}
          >
            <option value="standard">Estándar</option>
            <option value="expanded">Expandido</option>
          </select>
        </label>
        <small id="kindHint">{hints[kind]}</small>
        <div className="row">
          <button type="button" id="cancel" onClick={cancel}>
            Cancelar
          </button>
          <button className="primary">{group ? 'Guardar' : 'Crear'}</button>
        </div>
      </form>
      {group && (
        <div className="deleteGroup">
          <button type="button" className="danger" id="delete" onClick={remove}>
            Eliminar grupo
          </button>
        </div>
      )}
    </>
  )
}

type Confirmation = Buttons & {
  name: string
  groups: number
  quantity: number
  previous: string
  single?: string
}
export function Restore({
  name,
  groups,
  quantity,
  previous,
  single,
  cancel,
  submit,
}: Confirmation) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <h2>{single ? 'Importar grupo' : 'Restaurar inventario'}</h2>
      <p>{name}</p>
      <strong>
        {groups} grupo(s) · {quantity} {quantity === 1 ? 'carta' : 'cartas'}
      </strong>
      <div className="notice">
        {single
          ? 'Se añadirá el grupo «' + single + '» sin modificar los grupos actuales.'
          : 'Se reemplazarán los ' +
            previous +
            '. Exporta una copia antes de continuar si deseas conservarlos.'}
      </div>
      <div className="row">
        <button type="button" id="cancel" onClick={cancel}>
          Cancelar
        </button>
        <button className="primary">{single ? 'Añadir grupo' : 'Reemplazar inventario'}</button>
      </div>
    </form>
  )
}

type Destination = { groups: Group[]; exclude?: string }
function Target({ groups, exclude, onChange }: Destination & { onChange?: (id: string) => void }) {
  return (
    <select id="target" onChange={(event) => onChange?.(event.currentTarget.value)}>
      {groups
        .filter((g) => g.id !== exclude)
        .map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
    </select>
  )
}
function Footer({
  cancel,
  label,
  disabled = false,
}: {
  cancel: () => void
  label: string
  disabled?: boolean
}) {
  return (
    <div className="row">
      <button type="button" id="cancel" onClick={cancel}>
        Cancelar
      </button>
      <button disabled={disabled} className={label === 'Eliminar' ? 'primary danger' : 'primary'}>
        {label}
      </button>
    </div>
  )
}
export function Remove({
  group,
  groups,
  quantity,
  cancel,
  submit,
}: Buttons & Destination & { group: Group; quantity: number }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <h2>Eliminar grupo</h2>
      <p>
        Se eliminará «{group.name}».
        {energyCount(group) > 0 && ' También se quitarán las energías básicas asignadas al grupo.'}
      </p>
      {quantity > 0 && (
        <label>
          Transferir {quantity} {quantity === 1 ? 'carta' : 'cartas'} a
          <Target groups={groups} exclude={group.id} />
        </label>
      )}
      <Footer label="Eliminar" cancel={cancel} />
    </form>
  )
}
function ExchangePicker({
  rows,
  selected,
  choose,
}: {
  rows: Row[]
  selected?: Row
  choose: (card?: Row) => void
}) {
  const [query, setQuery] = useState('')
  if (!rows.length)
    return <small role="status">Este grupo no tiene otras cartas para intercambiar.</small>
  if (selected)
    return (
      <div className="row exchangeSelected">
        <span>
          {selected.name && <strong>{selected.name}</strong>}
          <small>
            {selected.code} {selected.number} · {selected.qty}{' '}
            {selected.qty === 1 ? 'disponible' : 'disponibles'}
          </small>
        </span>
        <button type="button" onClick={() => choose()}>
          Cambiar carta
        </button>
      </div>
    )
  const matches = visibleCards(rows, { query })
  return (
    <div className="exchangePicker">
      <label>
        Carta que recibirás
        <input
          type="search"
          placeholder="Nombre, expansión o número"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </label>
      {matches.length ? (
        <div className="exchangeChoices">
          {matches.map(({ r }) => (
            <button type="button" key={r.key} onClick={() => choose(r)}>
              <span>
                {r.name && <strong>{r.name} </strong>}
                {r.code} {r.number}
              </span>
              <b>×{r.qty}</b>
            </button>
          ))}
        </div>
      ) : (
        <small role="status">No se encontraron cartas con esa búsqueda.</small>
      )}
    </div>
  )
}

export function Adjust({
  card,
  groups,
  rows,
  move,
  cancel,
  submit,
}: Destination & {
  card: Row
  rows: Row[]
  move: boolean
  cancel: () => void
  submit: (quantity: number, destination: string, receive?: Row) => void
}) {
  const [amount, setAmount] = useState(move ? '1' : String(card.qty))
  const [destination, setDestination] = useState(
    () => groups.find((g) => g.id !== card.group)?.id ?? '',
  )
  const [exchange, setExchange] = useState(false)
  const [receive, choose] = useState<Row>()
  const limit = receive ? Math.min(card.qty, receive.qty) : card.qty
  const quantity = Number(amount)
  const ready =
    !exchange || (!!receive && Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= limit)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) submit(quantity, destination, receive)
      }}
    >
      <h2>{exchange ? 'Intercambiar cartas' : move ? 'Mover copias' : 'Ajustar cantidad'}</h2>
      <p>
        {[card.name, card.code, card.number].join(' ')} · {card.qty}
      </p>
      {move ? (
        <>
          <label>
            Destino
            <Target
              groups={groups}
              exclude={card.group}
              onChange={(id) => {
                setDestination(id)
                choose(undefined)
              }}
            />
          </label>
          <label className="exchangeMode">
            <input
              className="pick"
              type="checkbox"
              checked={exchange}
              onChange={(event) => {
                setExchange(event.currentTarget.checked)
                choose(undefined)
              }}
            />
            Intercambiar por otra carta
          </label>
          {exchange && (
            <ExchangePicker
              key={destination}
              rows={rows.filter((r) => r.group === destination && r.key !== card.key)}
              selected={receive}
              choose={choose}
            />
          )}
          <div className="moveQuantity">
            <label htmlFor="amount">{exchange ? 'Copias de cada carta' : 'Copias a mover'}</label>
            <QuantityControl
              name={card.name || card.code + ' ' + card.number}
              inputId="amount"
              min={1}
              max={limit}
              value={amount}
              onInput={setAmount}
            />
            {receive && <small aria-live="polite">Máximo por lado: {limit}</small>}
          </div>
        </>
      ) : (
        <label>
          Cantidad final en este grupo (0 para retirar)
          <input
            required
            type="number"
            inputMode="numeric"
            id="amount"
            min={0}
            max={999999999}
            value={amount}
            onChange={(event) => setAmount(event.currentTarget.value)}
          />
        </label>
      )}
      <Footer
        disabled={!ready}
        label={exchange ? 'Intercambiar' : move ? 'Mover' : 'Guardar'}
        cancel={cancel}
      />
    </form>
  )
}

export function Batch({
  groups,
  exclude,
  sources,
  cancel,
  transfer,
}: Destination & {
  sources: Row[]
  cancel: () => void
  transfer: (items: Row[], dest: string) => void
}) {
  const [destination, select] = useState(groups.find((g) => g.id !== exclude)!.id)
  const [values, update] = useState(() => sources.map(() => '1'))
  const moves = sources
    .map((r, i) => ({ ...r, qty: r.group === destination ? 0 : Number(values[i]) }))
    .filter((r) => r.qty)
  const sum = moves.reduce((n, r) => n + r.qty, 0)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (sum) transfer(moves, destination)
      }}
    >
      <h2>Mover selección</h2>
      <label>
        Grupo de destino
        <select id="target" value={destination} onChange={(e) => select(e.currentTarget.value)}>
          {groups
            .filter((g) => g.id !== exclude)
            .map((g) => (
              <option value={g.id} key={g.id}>
                {g.name}
              </option>
            ))}
        </select>
      </label>
      <small>Indica cuántas copias mover de cada ubicación. Usa 0 para omitirla.</small>
      <button
        type="button"
        id="allCopies"
        onClick={() =>
          update(sources.map((r, i) => (r.group === destination ? values[i] : String(r.qty))))
        }
      >
        Todas las copias
      </button>
      <div id="batchRows" className="stack">
        {sources.map((r, i) => (
          <div className="batchRow" key={i} hidden={r.group === destination}>
            <label>
              <span>
                {r.name || r.code} · {r.code} {r.number}
              </span>
              <small>
                Desde {groups.find((g) => g.id === r.group)?.name} · {r.qty}{' '}
                {r.qty === 1 ? 'carta' : 'cartas'}
              </small>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={r.qty}
                required
                disabled={r.group === destination}
                id={'units' + i}
                value={values[i]}
                onChange={(e) => {
                  const next = [...values]
                  next[i] = e.currentTarget.value
                  update(next)
                }}
              />
            </label>
          </div>
        ))}
      </div>
      <strong id="batchCount" role="status">
        {sum
          ? 'A mover: ' + sum + (sum === 1 ? ' carta' : ' cartas')
          : 'Elige otro destino o indica una cantidad.'}
      </strong>
      <Footer label="Mover" cancel={cancel} disabled={!sum} />
    </form>
  )
}
