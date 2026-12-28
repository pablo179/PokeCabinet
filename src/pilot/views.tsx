import { Viewer } from './Viewer'
import { Cards } from './Cards'
import {
  expansions,
  visibleCards,
  type SearchOptions,
  type CardWithLocations as Card,
} from '../features/inventory/filterCards'
import { total } from '../features/inventory/model'
import { Editor, Restore, Adjust, Batch, Remove } from './Dialogs'
import { DeckReport, type DeckReportProps } from '../features/decks/DeckReport'
import { createRoot, type Root } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { ReactNode } from 'react'
import { Header, Account, Navigation, Login } from './Session'
import { Registration } from './Registration'
import { Home, GroupPage, InventoryPage, Estimate } from './Screens'

const roots = new Map<Element, Root>()
function mount(element: Element, content: ReactNode) {
  let root = roots.get(element)
  if (!root) {
    element.replaceChildren()
    root = createRoot(element)
    roots.set(element, root)
  }
  flushSync(() => root.render(content))
}
function clear(element: Element) {
  roots.get(element)?.unmount()
  roots.delete(element)
}
function page(content: ReactNode) {
  const app = document.getElementById('app')!
  for (const element of roots.keys())
    if (element !== app && (!element.isConnected || app.contains(element))) clear(element)
  clear(app)
  mount(app, content)
}
export function shell() {
  mount(document.querySelector('header')!, <Header />)
}
export function toolbar() {
  mount(document.querySelector('nav')!, <Navigation />)
}
export function message(text: string) {
  page(text)
}
export function login(signIn: () => void, preview = false) {
  page(<Login signIn={signIn} preview={preview} />)
}
export function home(props: Parameters<typeof Home>[0]) {
  page(<Home {...props} />)
}
export function groupPage(props: Parameters<typeof GroupPage>[0]) {
  page(<GroupPage {...props} />)
}
export function inventoryPage(props: Parameters<typeof InventoryPage>[0]) {
  page(<InventoryPage {...props} />)
}
export function registration(props: Parameters<typeof Registration>[0]) {
  page(<Registration {...props} />)
}
export function viewer(target: HTMLDialogElement, props: Parameters<typeof Viewer>[0]) {
  clear(target)
  mount(target, <Viewer {...props} />)
  target.onclick = (event) => {
    if (event.target === target) target.close()
  }
  target.addEventListener(
    'close',
    () => {
      if (!target.open) clear(target)
    },
    { once: true },
  )
  target.showModal()
  target.scrollTop = 0
}
export function estimate(props: Parameters<typeof Estimate>[0]) {
  const target = document.getElementById('valuation')
  if (target) mount(target, <Estimate {...props} />)
}
export function cards(props: Omit<Parameters<typeof Cards>[0], 'toolbar' | 'container'>) {
  const target = document.getElementById('list')!
  let toolbar = document.getElementById('selectionTools')
  if (!toolbar) {
    toolbar = document.createElement('div')
    toolbar.id = 'selectionTools'
    toolbar.style.display = 'contents'
    target.before(toolbar)
  }
  mount(target, <Cards {...props} container={target} toolbar={toolbar} />)
}

export function deck(container: Element, props: DeckReportProps) {
  mount(container, <DeckReport {...props} />)
}

function dialog(content: ReactNode) {
  const modal = document.getElementById('modal') as HTMLDialogElement
  clear(modal)
  mount(modal, content)
  modal.addEventListener(
    'close',
    () => {
      if (!modal.open) clear(modal)
    },
    { once: true },
  )
  modal.showModal()
}
export function editor(props: Parameters<typeof Editor>[0]) {
  dialog(<Editor {...props} />)
}
export function restore(props: Parameters<typeof Restore>[0]) {
  dialog(<Restore {...props} />)
  document.getElementById('cancel')?.focus()
}

export function filter(data: Card[], options: SearchOptions, list: () => void) {
  const codes = expansions(data)
  if (!codes.includes(options.code ?? '')) options.code = ''
  const find = document.getElementById('find') as HTMLInputElement
  const panel = document.createElement('section')
  panel.className = 'stack'
  panel.style.gap = '8px'
  find.after(panel)
  find.value = options.query ?? ''
  find.oninput = () => {
    options.query = find.value
    list()
  }
  mount(
    panel,
    <>
      <div className="pair">
        <label>
          Expansión
          <select
            id="filter-code"
            defaultValue={options.code}
            onChange={(e) => {
              options.code = e.currentTarget.value
              list()
            }}
          >
            <option value="">Todas</option>
            {codes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ordenar por
          <select
            id="order"
            defaultValue={options.order ?? 'name'}
            onChange={(e) => {
              options.order = e.currentTarget.value
              list()
            }}
          >
            <optgroup label="Última modificación">
              <option value="-modified">Más recientes</option>
              <option value="modified">Más antiguas</option>
            </optgroup>
            <option value="name">Nombre A–Z</option>
            <option value="-name">Nombre Z–A</option>
            <option value="number">Número ↑</option>
            <option value="-number">Número ↓</option>
            <option value="-qty">Cantidad ↓</option>
            <option value="qty">Cantidad ↑</option>
          </select>
        </label>
      </div>
      <div className="row">
        <small id="matches" role="status" />
        <button
          id="resetView"
          className="plain"
          onClick={() => {
            const select = document.getElementById('filter-code') as HTMLSelectElement
            select.value = ''
            find.value = ''
            options.query = ''
            options.code = ''
            list()
          }}
        >
          Limpiar filtros
        </button>
      </div>
    </>,
  )
  list()
}
export function filtered(data: Card[], options: SearchOptions) {
  const result = visibleCards(data, options)
  const copies = result.reduce((sum, { r }) => sum + r.qty, 0)
  document.getElementById('matches')!.textContent =
    copies + (copies === 1 ? ' carta' : ' cartas') + ' de ' + total(data)
  return result
}

export function adjust(props: Parameters<typeof Adjust>[0]) {
  dialog(<Adjust {...props} />)
}
export function batch(props: Parameters<typeof Batch>[0]) {
  dialog(<Batch {...props} />)
}
export function remove(props: Parameters<typeof Remove>[0]) {
  dialog(<Remove {...props} />)
}

export function sync(props: Parameters<typeof Account>[0]) {
  mount(document.querySelector('aside')!, <Account {...props} />)
}
