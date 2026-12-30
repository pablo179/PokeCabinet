import { useState, useRef, useEffect } from 'react'
import { QuantityControl } from '../components/QuantityControl'
import type { Row } from '../features/inventory/model'
import { CardFilters, matchSummary } from './CardFilters'
import {
  expansions,
  visibleCards,
  type SearchOptions,
  type CardWithLocations,
} from '../features/inventory/filterCards'

type Card = CardWithLocations
export type CardActions = {
  move: (items: Card[], completed: () => void) => void
  open: (item: Row) => void
  adjust: (item: Row) => void
  price: (key: string) => string
  change: (item: Row, qty: number) => void
}
export type CardsProps = {
  data: Card[]
  actions: CardActions
  location?: (key: string, group: string) => void
  destination?: boolean
  options?: SearchOptions
  apply?: (options: SearchOptions) => void
}
export function Cards({ data, actions, location, destination, options, apply }: CardsProps) {
  const [local, setLocal] = useState<SearchOptions>({})
  const filters = options ?? local
  const update = apply ?? setLocal
  const codes = expansions(data)
  const code = codes.includes(filters.code ?? '') ? filters.code : ''
  const current = { ...filters, code }
  const entries = visibleCards(data, current)
  const general = !!location
  const { price, change, move, open, adjust } = actions
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const picked = data.filter((row) => selected.has(row.key))
  const selecting = picked.length > 0
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const held = useRef<string | null>(null)
  function toggle(key: string) {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }
  function release() {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
  }
  useEffect(() => release, [])
  return (
    <>
      <input
        id="find"
        type="search"
        aria-label={
          destination
            ? 'Buscar en el grupo de destino'
            : general
              ? 'Buscar en el inventario'
              : 'Buscar carta'
        }
        placeholder={
          destination
            ? 'Buscar en este grupo'
            : general
              ? 'Nombre, expansión, número o grupo'
              : 'Buscar por nombre, código o número'
        }
        value={filters.query ?? ''}
        onChange={(e) => update({ ...current, query: e.currentTarget.value })}
      />
      <section className="stack" style={{ gap: '8px' }}>
        <CardFilters
          codes={codes}
          options={current}
          apply={(patch) => update({ ...current, ...patch })}
          summary={matchSummary(entries, data)}
        />
      </section>
      {general && <small>Selecciona una ubicación para gestionar sus copias.</small>}
      <div id="selectionTools" style={{ display: 'contents' }}>
        <small className="holdHint">Mantén pulsada una carta para seleccionar varias.</small>
        <section id="batch" hidden={!selecting}>
          <b id="picked">{picked.length} selec.</b>
          <button id="clearBatch" onClick={() => setSelected(new Set())}>
            Cancelar
          </button>
          <button
            className="primary"
            id="moveBatch"
            onClick={() => move(picked, () => setSelected(new Set()))}
          >
            Mover
          </button>
        </section>
      </div>
      <div id="list" className={selecting ? 'stack cardList selecting' : 'stack cardList'}>
        {renderRows()}
      </div>
    </>
  )
  function renderRows() {
    if (!entries.length)
      return data.length ? (
        'Sin coincidencias'
      ) : (
        <div className="empty">
          {general
            ? 'Las cartas que registres en tus grupos aparecerán aquí.'
            : 'Aún no hay cartas registradas con expansión y número.'}
        </div>
      )
    return entries.map(({ r }) => (
      <article
        key={r.key}
        className={(general ? 'box' : 'box editableCard') + (selected.has(r.key) ? ' chosen' : '')}
      >
        <input
          type="checkbox"
          className="pick"
          aria-label={'Seleccionar ' + [r.name, r.code, r.number].join(' ')}
          checked={selected.has(r.key)}
          onChange={() => toggle(r.key)}
        />
        <button
          className="plain openCard"
          data-key={r.key}
          title="Ampliar carta"
          onPointerDown={(e) => {
            release()
            held.current = null
            if (!e.isPrimary || e.pointerType === 'mouse') return
            const button = e.currentTarget
            hold.current = {
              x: e.clientX,
              y: e.clientY,
              timer: setTimeout(() => {
                if (button.isConnected) {
                  held.current = r.key
                  toggle(r.key)
                }
              }, 500),
            }
          }}
          onPointerMove={(e) => {
            const start = hold.current
            if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) release()
          }}
          onPointerCancel={release}
          onPointerUp={release}
          onContextMenu={(e) => {
            if (hold.current || held.current === r.key) e.preventDefault()
          }}
          onClick={() => {
            if (held.current === r.key) {
              held.current = null
              return
            }
            if (selecting) toggle(r.key)
            else open(r)
          }}
        >
          {general ? (
            <span className="row">
              <strong>{r.name || r.code}</strong>
              <b className="qty">{r.qty}</b>
            </span>
          ) : (
            <strong>{r.name || r.code}</strong>
          )}
          {r.code + ' ' + r.number}
          <small className="unitPrice" data-key={r.key}>
            {price(r.key)}
          </small>
        </button>
        {general ? (
          <div className="row wrap" style={{ justifyContent: 'flex-start' }}>
            {r.locations?.map((l) => (
              <button
                key={l.id}
                onClick={() => location?.(r.key, l.id)}
                data-group={l.id}
                style={{ overflowWrap: 'anywhere', background: 'var(--surfaceElevated)' }}
              >
                {l.name} {l.qty} →
              </button>
            ))}
          </div>
        ) : (
          <div className="cardActions" data-key={r.key}>
            <QuantityControl
              name={r.name || r.code + ' ' + r.number}
              quantity={r.qty}
              onChange={(qty) => change(r, qty)}
            />
            <button onClick={() => adjust(r)} data-move="1">
              Mover →
            </button>
          </div>
        )}
      </article>
    ))
  }
}
