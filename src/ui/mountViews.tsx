import type { ThemeSettings } from '../theme'
import { Editor, Adjust, Batch, Remove } from './Dialogs'
import { DeckReport, type DeckReportProps } from '../features/decks/DeckReport'
import { createRoot, type Root } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { ReactNode } from 'react'
import { Header } from './AccountNavigation'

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
export function mountHeader(theme: ThemeSettings) {
  mount(document.querySelector('header')!, <Header theme={theme} />)
}
export function releaseDeck() {
  const target = document.getElementById('deckReview')
  if (target) clear(target)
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
export function adjust(props: Parameters<typeof Adjust>[0]) {
  dialog(<Adjust {...props} />)
}
export function batch(props: Parameters<typeof Batch>[0]) {
  dialog(<Batch {...props} />)
}
export function remove(props: Parameters<typeof Remove>[0]) {
  dialog(<Remove {...props} />)
}
