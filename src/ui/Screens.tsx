import { Cards, type CardActions, type CardsProps } from './Cards'
import { Restore } from './Dialogs'
import { prepareRestore } from '../features/backups/prepareRestore'
import { createPortal } from 'react-dom'
import { useLayoutEffect, useRef, useState } from 'react'
import {
  energyCount,
  total,
  norm,
  type Group,
  type Inventory,
  type Row,
} from '../features/inventory/model'
import { EnergyManager } from '../features/energies/EnergyManager'
import { EnergySummary } from '../features/energies/EnergySummary'
import type { EnergyType, Energies } from '../features/energies/energyTypes'
import type { Valuation } from '../features/pricing/valuation'

const labels = {
  collection: 'Colección',
  official: 'Mazo oficial de juego',
  casual: 'Mazo informal de juego',
}
const icons = {
  collection: 'group-collection.svg',
  official: 'group-deck-official.svg',
  casual: 'group-deck-informal.svg',
}
function count(n: number) {
  return n + ' carta' + (n === 1 ? '' : 's')
}

function DeckStatus({
  group,
  items,
  compact = false,
}: {
  group: Group
  items: Row[]
  compact?: boolean
}) {
  const size = total(items) + energyCount(group)
  if (group.kind === 'collection')
    return compact ? (
      <>
        <small className="groupType">{labels.collection}</small>
        <small>{count(size)}</small>
      </>
    ) : null
  const format =
    group.kind === 'official' ? (group.format === 'expanded' ? 'Expandido' : 'Estándar') : ''
  const diff = 60 - size
  const message =
    diff === 0
      ? 'Cantidad completa'
      : (diff > 0 ? (diff === 1 ? 'Falta ' : 'Faltan ') : diff === -1 ? 'Sobra ' : 'Sobran ') +
        count(Math.abs(diff))
  const badge = (
    <small className={'deckSize ' + (diff ? 'warn' : 'done')}>
      <span style={{ whiteSpace: 'nowrap' }}>{size}/60</span> · {message}
    </small>
  )
  return compact ? (
    <>
      <small className="groupType">
        {labels[group.kind]}
        {format && <span className="groupFormat">{format}</span>}
      </small>
      {badge}
    </>
  ) : (
    <div className="deckStatus" role="status">
      {badge}
      {format && <small className="deckSource">{format}</small>}
    </div>
  )
}
export function Estimate({
  value,
  shared,
  stale,
  global,
}: {
  value: Valuation
  shared: boolean
  stale: boolean
  global: boolean
}) {
  const { cents, priced, total: n } = value
  if (!n) return null
  const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
  return (
    <details className="estimate">
      <summary>
        {stale && 'Última valoración · '}
        {priced ? '≈ ' + money.format(cents / 100) : 'Sin precios guardados'} · {priced} de{' '}
        {count(n)}
        {stale && ' · Pendiente de recalcular'}
      </summary>
      <small>
        {global
          ? shared
            ? 'Total compartido entre tus dispositivos.'
            : 'Estimación local.'
          : 'Estimación de este grupo con precios de este dispositivo.'}{' '}
        {stale && 'Abre la app con conexión en el dispositivo que conserva los precios. '}Incluye
        las copias con precio, sin filtros. Los precios individuales se guardan localmente. Se
        prioriza TCGplayer y se usa Cardmarket como alternativa. Tasas fijas de referencia de 2025:
        1 USD = 19.21 MXN y 1 EUR ≈ 21.71 MXN.
      </small>
    </details>
  )
}

export type Actions = {
  go: (page: 'home' | 'group' | 'inventory' | 'add', id?: string) => void
  edit: (id?: string) => void
  download: (id?: string) => void
  restore: (next: Inventory, replaceAll: boolean) => Promise<void>
  saveEnergy: (energy: Energies) => void
}
type RestoreDraft = Extract<Awaited<ReturnType<typeof prepareRestore>>, { next: Inventory }>
function Backup({ state, actions }: { state: Inventory; actions: Actions }) {
  const [draft, setDraft] = useState<RestoreDraft | null>(null)
  const saving = useRef(false)
  const modal = document.getElementById('modal') as HTMLDialogElement
  useLayoutEffect(() => {
    if (!draft) return
    function closed() {
      if (!modal.open) setDraft(null)
    }
    modal.addEventListener('close', closed)
    modal.showModal()
    modal.querySelector<HTMLButtonElement>('#cancel')?.focus()
    return () => {
      modal.removeEventListener('close', closed)
      modal.close()
    }
  }, [draft, modal])
  async function load(file: File) {
    try {
      const result = await prepareRestore(file, state)
      if (!input.current) return
      if ('error' in result) return alert(result.error)
      setDraft(result)
    } catch {
      if (!input.current) return
      console.error('Error inesperado al preparar la importación del respaldo.')
      alert(
        'Ocurrió un error inesperado al preparar la importación. Vuelve a intentarlo. No se modificó el inventario.',
      )
    }
  }
  async function confirmRestore() {
    if (!draft || saving.current || !modal.open) return
    saving.current = true
    try {
      await actions.restore(draft.next, !draft.single)
    } finally {
      saving.current = false
      setDraft(null)
    }
  }

  const input = useRef<HTMLInputElement>(null)
  return (
    <details className="backup">
      <summary>Respaldo del inventario</summary>
      <div className="pair">
        <button id="download" onClick={() => actions.download()}>
          ↓ Exportar JSON
        </button>
        <button id="restore" onClick={() => input.current?.click()}>
          ↑ Importar JSON
        </button>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept=".json,application/json"
        id="jsonFile"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void load(file)
        }}
      />
      {draft &&
        createPortal(
          <Restore
            name={draft.name}
            groups={draft.groups}
            quantity={draft.quantity}
            single={draft.single}
            previous={state.groups.length + ' grupos actuales y sus ' + count(total(state.rows))}
            cancel={() => modal.close()}
            submit={confirmRestore}
          />,
          modal,
        )}
    </details>
  )
}
export function Home({
  state,
  adding,
  actions,
  estimate,
}: {
  estimate: import('react').ReactNode

  state: Inventory
  adding: boolean
  actions: Actions
}) {
  const [query, setQuery] = useState('')
  const groups = state.groups.filter((g) => norm(g.name).includes(norm(query)))
  const size = total(state.rows)
  return (
    <>
      <section className="hero" aria-labelledby="collectionTitle">
        <img
          className="deckArt"
          alt=""
          src="./poke-assets/banner-cards-480.webp"
          srcSet="./poke-assets/banner-cards-480.webp 480w, ./poke-assets/banner-cards-960.webp 960w"
          sizes="(max-width: 690px) calc(33.3vw - 8px), 220px"
          width="480"
          height="338"
          draggable={false}
        />
        <div>
          <h1 id="collectionTitle">Mi colección</h1>
          <b>{size}</b> {size === 1 ? 'carta' : 'cartas'}
          <br />
          <span>
            {new Set(state.rows.map((r) => r.key)).size} distintas · {state.groups.length} grupos
          </span>
        </div>
      </section>
      <div className="stack">
        <div id="valuation" style={{ display: 'contents' }}>
          {estimate}
        </div>
        <div className="row">
          <h2 style={{ margin: 0 }}>Mis grupos</h2>
          <button className="primary" id="new" onClick={() => actions.edit()}>
            ＋ Crear grupo
          </button>
        </div>
        <button id="general" className="row wrap" onClick={() => actions.go('inventory')}>
          <strong>Inventario general</strong>
          <span>Ver todo →</span>
        </button>
        {state.groups.length ? (
          <>
            <input
              id="find"
              type="search"
              placeholder="Buscar grupo"
              aria-label="Buscar grupo"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
            />
            <div className="grid" id="list">
              {groups.length
                ? groups.map((g) => (
                    <button
                      key={g.id}
                      className="tile"
                      data-id={g.id}
                      onClick={() => actions.go('group', g.id)}
                    >
                      <img className="groupIcon" alt="" src={'./poke-assets/' + icons[g.kind]} />
                      {g.name}
                      <DeckStatus
                        group={g}
                        items={state.rows.filter((r) => r.group === g.id)}
                        compact
                      />
                    </button>
                  ))
                : 'Sin coincidencias'}
            </div>
          </>
        ) : (
          <div className="empty">
            <h2>{adding ? 'Elige dónde guardar tus cartas' : 'Crea tu primer grupo'}</h2>
            <p>Usa el nombre de una caja, una carpeta o un mazo.</p>
            <button id="start" onClick={() => actions.edit()}>
              Crear mi primer grupo
            </button>
          </div>
        )}
        <Backup state={state} actions={actions} />
      </div>
    </>
  )
}
export function InventoryPage({
  state,
  items,
  cardActions,
  location,
  back,
  estimate,
}: {
  estimate: import('react').ReactNode

  state: Inventory
  items: CardsProps['data']
  cardActions: CardActions
  location: NonNullable<CardsProps['location']>
  back: () => void
}) {
  return (
    <div className="stack">
      <div>
        <button id="back" onClick={back}>
          ‹ PokéCabinet
        </button>
      </div>
      <div>
        <h1>Inventario general</h1>
        {count(total(state.rows))} · {items.length} cartas distintas
      </div>
      <div id="valuation" style={{ display: 'contents' }}>
        {estimate}
      </div>
      <Cards data={items} actions={cardActions} location={location} />
    </div>
  )
}
export function GroupPage({
  group,
  items,
  cardActions,
  actions,
  estimate,
}: {
  estimate: import('react').ReactNode

  cardActions: CardActions
  group: Group
  items: Row[]
  actions: Actions
}) {
  const [editing, edit] = useState<EnergyType | null | false>(false)
  const energy = energyCount(group)
  const cards = total(items)
  return (
    <div className="stack">
      <section className="groupTitle">
        <small className="kindLabel">{labels[group.kind]}</small>
        <h1>{group.name}</h1>
        <small id="groupCount">
          {energy ? (
            <>
              <strong>{count(cards + energy)}</strong> · {cards} registradas + {energy}{' '}
              {energy === 1 ? 'energía básica' : 'energías básicas'}
            </>
          ) : (
            count(cards) +
            ' · ' +
            (items.length === 1 ? '1 carta distinta' : items.length + ' cartas distintas')
          )}
        </small>
        <DeckStatus group={group} items={items} />
        <div className="groupTools">
          <button id="back" onClick={() => actions.go('home')}>
            ‹ PokéCabinet
          </button>
          <button id="rename" onClick={() => actions.edit(group.id)}>
            Editar grupo
          </button>
        </div>
      </section>
      {group.kind !== 'collection' && <section id="deckReview" />}
      <div id="valuation" style={{ display: 'contents' }}>
        {estimate}
      </div>
      <button id="here" className="primary" onClick={() => actions.go('add', group.id)}>
        ＋ Agregar carta a este grupo
      </button>
      <button id="addEnergy" onClick={() => edit(null)}>
        Administrar energías básicas
      </button>
      <EnergySummary energy={group.energy ?? {}} onEdit={edit} />
      {editing !== false && (
        <EnergyManager
          energy={group.energy ?? {}}
          cards={cards}
          editing={editing ?? undefined}
          onCancel={() => edit(false)}
          onSave={(next) => {
            edit(false)
            actions.saveEnergy(next)
          }}
        />
      )}
      <button id="download" onClick={() => actions.download(group.id)}>
        ↓ Exportar grupo en JSON
      </button>
      <Cards data={items} actions={cardActions} />
    </div>
  )
}
