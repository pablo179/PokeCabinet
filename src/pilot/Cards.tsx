import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { QuantityControl } from '../components/QuantityControl'
import type { Row } from '../features/inventory/model'
import type { CardWithLocations } from '../features/inventory/filterCards'

type Card = CardWithLocations
type Props = {
  toolbar: Element
  container: Element
  move: (items: Card[]) => void
  data: Card[]
  open: (item: Row, controls: Element) => void
  adjust: (item: Row) => void
  location: (button: HTMLButtonElement) => void
  entries: { r: Card; i: number }[]
  size: number
  general: boolean
  price: (key: string) => string
  change: (item: Row, qty: number) => void
}
export function Cards({
  data,
  entries,
  size,
  general,
  price,
  change,
  container,
  toolbar,
  move,
  open,
  adjust,
  location,
}: Props) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set())
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const held = useRef<number | null>(null)
  function toggle(index: number) {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }
  function release() {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
  }
  useEffect(() => release, [])
  useLayoutEffect(() => {
    container.classList.toggle('selecting', selected.size > 0)
  }, [container, selected])
  return (
    <>
      {createPortal(
        <>
          <small className="holdHint">Mantén pulsada una carta para seleccionar varias.</small>
          <section id="batch" hidden={!selected.size}>
            <b id="picked">{selected.size} selec.</b>
            <button id="clearBatch" onClick={() => setSelected(new Set())}>
              Cancelar
            </button>
            <button
              className="primary"
              id="moveBatch"
              onClick={() => move([...selected].map((index) => data[index]))}
            >
              Mover
            </button>
          </section>
        </>,
        toolbar,
      )}
      {renderRows()}
    </>
  )
  function renderRows() {
    if (!entries.length)
      return size ? (
        'Sin coincidencias'
      ) : (
        <div className="empty">
          {general
            ? 'Las cartas que registres en tus grupos aparecerán aquí.'
            : 'Aún no hay cartas registradas con expansión y número.'}
        </div>
      )
    return entries.map(({ r, i }) => (
      <article
        key={i}
        className={(general ? 'box' : 'box editableCard') + (selected.has(i) ? ' chosen' : '')}
      >
        <input
          type="checkbox"
          className="pick"
          aria-label={'Seleccionar ' + [r.name, r.code, r.number].join(' ')}
          checked={selected.has(i)}
          onChange={() => toggle(i)}
        />
        <button
          className="plain openCard"
          data-index={i}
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
                  held.current = i
                  toggle(i)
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
            if (hold.current || held.current === i) e.preventDefault()
          }}
          onClick={(e) => {
            if (held.current === i) {
              held.current = null
              return
            }
            if (selected.size) toggle(i)
            else open(r, e.currentTarget.nextElementSibling!)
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
                onClick={(e) => location(e.currentTarget)}
                data-group={l.id}
                data-card={i}
                style={{ overflowWrap: 'anywhere', background: 'var(--surfaceElevated)' }}
              >
                {l.name} {l.qty} →
              </button>
            ))}
          </div>
        ) : (
          <div className="cardActions">
            <QuantityControl
              name={r.name || r.code + ' ' + r.number}
              quantity={r.qty}
              onChange={(qty) => change(r, qty)}
            />
            <button data-index={i} onClick={() => adjust(r)} data-move="1">
              Mover →
            </button>
          </div>
        )}
      </article>
    ))
  }
}
