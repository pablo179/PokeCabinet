import { createPortal } from 'react-dom'
import { memo, useLayoutEffect, useState, useEffect, useRef } from 'react'
import { cardKey } from '../features/inventory/model'
import type { CardWithLocations } from '../features/inventory/filterCards'
import type { createCatalog } from '../services/catalog'

type Props = ReturnType<typeof createCatalog> & {
  card: CardWithLocations
  close: () => void
  locate?: (group: string) => void
  adjust: (step?: number, move?: boolean) => void
  hasPrice: () => boolean
  price: (full?: boolean) => string
  store: (pricing: unknown, fresh: boolean) => boolean
}

async function findCard(
  { catalog, cardDetails, card }: Props,
  signal: AbortSignal,
  refresh = false,
) {
  const query = 'sets?abbreviation.official=' + encodeURIComponent('eq:' + card.code)
  let sets = await catalog('es-mx/' + query, signal)
  if (!Array.isArray(sets) || !sets.length) sets = await catalog('en/' + query, signal)
  if (!Array.isArray(sets)) throw Error('Expansión no disponible')
  const [local, denominator] = card.number.split('/')
  const candidates = sets.filter((set) => {
    if (!denominator) return true
    const count = set.cardCount
    return (
      count &&
      typeof count === 'object' &&
      'official' in count &&
      count.official === Number(denominator)
    )
  })
  if (candidates.length !== 1 || typeof candidates[0].id !== 'string')
    throw Error('Expansión ambigua')
  const details = await cardDetails(candidates[0].id, local, signal, refresh)
  if (
    !details ||
    Array.isArray(details) ||
    typeof details.localId !== 'string' ||
    cardKey(card.code, details.localId) !== card.key
  )
    throw Error('Impresión incorrecta')
  return details
}

const unavailable =
  'No se pudo cargar la imagen. Revisa tu conexión o la disponibilidad de esta carta en TCGdex.'
export function CardDialog(props: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.scrollTop = 0
    dialog.querySelector('button')?.focus()
    return () => dialog.close()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      id="viewer"
      aria-labelledby="cardTitle"
      onCancel={(e) => {
        e.preventDefault()
        props.close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) props.close()
      }}
    >
      <CardDetails {...props} />
    </dialog>,
    document.body,
  )
}

const CardDetails = memo(function CardDetails(props: Props) {
  const { card: r, close, adjust, locate, price, store } = props
  const [src, setImage] = useState('')
  const [failed, fail] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [label, update] = useState(() => price())
  const current = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12000)
    async function load() {
      try {
        const card = await findCard(props, controller.signal)
        if (controller.signal.aborted) return
        if (store(card.pricing, false)) update(price())
        if (typeof card.image !== 'string' || !card.image.startsWith('https://assets.tcgdex.net/'))
          throw Error()
        setImage(card.image + '/high.webp')
      } catch {
        fail(true)
      } finally {
        clearTimeout(timeout)
      }
    }
    void load()
    return () => {
      controller.abort()
      current.current?.abort()
      clearTimeout(timeout)
    }
  }, [props, store, price])
  async function refresh() {
    const controller = new AbortController()
    current.current = controller
    const timeout = setTimeout(() => controller.abort(), 10000)
    setBusy(true)
    setNotice('')
    try {
      const data = await findCard(props, controller.signal, true)
      if (controller.signal.aborted) throw Error()
      if (!store(data.pricing, true)) {
        setNotice('TCGdex no devolvió un precio disponible.')
        return
      }
      update(price())
      setNotice(
        'Precio actualizado · ' +
          new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
      )
    } catch {
      setNotice(
        (navigator.onLine ? 'No se pudo consultar TCGdex.' : 'Sin conexión.') +
          (props.hasPrice()
            ? ' Se conserva el precio anterior.'
            : ' Inténtalo de nuevo más tarde.'),
      )
    } finally {
      clearTimeout(timeout)
      setBusy(false)
    }
  }
  return (
    <>
      <div className="row">
        <strong id="cardTitle">{r.name || r.code}</strong>
        <b className="qty" aria-live="polite">
          {r.qty}
        </b>
        <button autoFocus onClick={close}>
          Cerrar
        </button>
      </div>
      {(!src || failed) && <p role="status">{failed ? unavailable : 'Cargando imagen…'}</p>}
      {src && !failed && (
        <img
          alt={r.name || 'Carta ampliada'}
          crossOrigin="anonymous"
          src={src}
          onError={() => fail(true)}
        />
      )}
      <small>
        {r.code} · {r.number}
      </small>
      <div className="pricePanel">
        <div>
          <strong id="viewerPrice">{label}</strong>
          <small id="priceSource">{price(true).slice(label.length + 3)}</small>
        </div>
        <button type="button" id="refreshPrice" disabled={busy} onClick={refresh}>
          {busy ? 'Consultando…' : 'Actualizar precio'}
        </button>
        <small id="priceResult" role="status">
          {notice}
        </small>
      </div>
      {locate ? (
        <div className="row wrap">
          {r.locations?.map((location) => (
            <button key={location.id} data-group={location.id} onClick={() => locate(location.id)}>
              {location.name} {location.qty} →
            </button>
          ))}
        </div>
      ) : (
        <div className="row wrap">
          <div className="row" style={{ margin: 0, gap: 4, flexWrap: 'wrap' }}>
            <button style={{ width: 44 }} aria-label="Quitar una copia" onClick={() => adjust(-1)}>
              −
            </button>
            <button onClick={() => adjust()}>Ajustar cantidad</button>
            <button style={{ width: 44 }} aria-label="Agregar una copia" onClick={() => adjust(1)}>
              +
            </button>
          </div>
          <button onClick={() => adjust(undefined, true)}>Mover →</button>
        </div>
      )}
    </>
  )
})
