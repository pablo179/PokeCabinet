import type { SearchOptions } from '../features/inventory/filterCards'
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { total, type Group, type Row } from '../features/inventory/model'
import { Cards, type CardActions } from './Cards'

const media = window.matchMedia('(min-width:1024px)')
function subscribe(change: () => void) {
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}
function isWide() {
  return media.matches
}

type Props = { group: Group; items: Row[]; actions: CardActions }
export function DestinationPanel({ group, items, actions }: Props) {
  const wide = useSyncExternalStore(subscribe, isWide)
  const [options, setOptions] = useState<SearchOptions>({ order: '-modified' })
  const panel = useRef<HTMLElement>(null)
  const copies = total(items)
  useLayoutEffect(() => {
    const el = panel.current
    if (el && wide) el.scrollTop = options.order === 'modified' ? el.scrollHeight : 0
  }, [options.order, wide])
  return (
    <section
      id="destinationPanel"
      ref={panel}
      className="stack"
      aria-label="Cartas del grupo de destino"
    >
      {wide && (
        <>
          <div>
            <h2>{group.name}</h2>
            <small>
              {copies} carta{copies === 1 ? '' : 's'}
            </small>
          </div>
          <Cards actions={actions} data={items} options={options} apply={setOptions} destination />
        </>
      )}
    </section>
  )
}
