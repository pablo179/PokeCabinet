import { useState } from 'react'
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
function Target({ groups, exclude }: Destination) {
  return (
    <select id="target">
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
export function Adjust({
  card,
  groups,
  move,
  cancel,
  submit,
}: Buttons & Destination & { card: Row; move: boolean }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <h2>{move ? 'Mover copias' : 'Ajustar cantidad'}</h2>
      <p>
        {[card.name, card.code, card.number].join(' ')} · {card.qty}
      </p>
      {move && (
        <label>
          Destino
          <Target groups={groups} exclude={card.group} />
        </label>
      )}
      <label>
        {move ? 'Copias a mover' : 'Cantidad final en este grupo (0 para retirar)'}
        <input
          required
          type="number"
          inputMode="numeric"
          id="amount"
          min={move ? 1 : 0}
          max={move ? card.qty : 999999999}
          defaultValue={move ? 1 : card.qty}
        />
      </label>
      <Footer label={move ? 'Mover' : 'Guardar'} cancel={cancel} />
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
