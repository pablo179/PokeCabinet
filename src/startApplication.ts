import { norm, total, groupSettings } from './features/inventory/model.ts'
import { exportData } from './features/backups/exportData.ts'
import { createPriceLine } from './features/pricing/priceLine.ts'
import { createPrices } from './features/pricing/prices.ts'
import { createCatalog } from './services/catalog.ts'
import {
  registerCard,
  removeGroup,
  exchangeCards,
  transfer,
  setQuantity,
} from './features/inventory/operations.ts'
import { createApplication } from './ui/Application'
import type { Row, Inventory } from './features/inventory/model.ts'
import type { Services } from './ui/Application'
import type { Actions } from './ui/Screens'
import type { CardActions } from './ui/Cards'
import type { CardWithLocations } from './features/inventory/filterCards'
import type { CardLookupCatalog } from './services/cardLookup'
import * as views from './ui/mountViews'
import { createDeckReview } from './services/deckReview.js'
import { openBackend } from '#backend'

const modal = document.getElementById('modal') as HTMLDialogElement
const count = (n: number) => n + ' carta' + (n === 1 ? '' : 's')

// Solo se retiran los datos derivados por carta de las versiones anteriores.
function clearLegacyCardCache() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('cartadex.price.') || key.startsWith('cartadex.rules.v1.'))
        localStorage.removeItem(key)
    }
  } catch {
    // El navegador puede bloquear el almacenamiento local.
  }
}

export function startApplication() {
  clearLegacyCardCache()
  const notify = (message: string) => ui.notify(message)
  const pricing = createPrices((key, refresh) => {
    if (store.getSnapshot().inventory?.rows.some((r) => r.key === key)) store.syncValue(refresh)
  })
  const { priceFor, savePrice, rates } = pricing
  const priceLine = createPriceLine(priceFor, rates)

  const { store, identity } = openBackend(pricing, notify)
  const { cardDetails, catalog } = createCatalog()

  const deckReview = createDeckReview({ catalog, renderDeck: views.deck })
  const ui = createApplication({
    store,
    identity,
    priceFor,
    actions: screenActions,
    cards: cardActions,
    cardRegistration: cardRegistrationProps,
    cardDialog: showCard,
    review: (g, items) => {
      void deckReview.mount(g, items)
    },
  })
  function inventory() {
    const current = store.getSnapshot().inventory
    if (!current) throw Error('Sesión cerrada')
    return current
  }
  async function save(
    next: Inventory,
    msg: string,
    after: () => void,
    addition?: Row,
    replaceAll = false,
  ) {
    if (store.getSnapshot().busy || !inventory()) return
    const token = ui.generation
    try {
      const saved = await store.save(next, addition, replaceAll)
      if (!saved || token !== ui.generation) return
      modal.close()
      after()
      notify(addition && !navigator.onLine ? 'Guardada localmente. Pendiente de sincronizar.' : msg)
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error))
      if (token !== ui.generation) return
      modal.close()
      if (err.message === 'offline')
        return alert(
          'Espera a tener conexión y terminar la sincronización. Puedes seguir registrando cartas en tus grupos.',
        )
      if (err.message === 'stale')
        return alert(
          'Otro dispositivo modificó el inventario. Revisa las cantidades y vuelve a intentarlo.',
        )
      alert(
        'No se guardó el cambio. Comprueba la conexión y los permisos. ' +
          (('code' in err && err.code) || err.message),
      )
    }
  }

  const group = (id?: string) => inventory().groups.find((g) => g.id === id)
  const rows = (id: string) => inventory().rows.filter((r) => r.group === id)
  function screenActions(id: string, adding: boolean): Omit<Actions, 'go'> {
    return {
      edit: (groupId) => edit(groupId, undefined, adding),
      download: exportJSON,
      restore: (next, replaceAll) =>
        save(next, 'Importación completada', () => ui.navigate('home'), undefined, replaceAll),
      saveEnergy(energy) {
        const next = structuredClone(inventory())
        next.groups.find((g) => g.id === id)!.energy = energy
        save(next, 'Energías básicas actualizadas', ui.refresh)
      },
    }
  }

  function confirmGroupDeletion(id: string) {
    const items = rows(id),
      g = group(id)!
    if (items.length && inventory().groups.length === 1)
      return alert('Crea otro grupo para recibir las cartas antes de eliminar este.')
    modal.close()
    views.remove({
      group: g,
      groups: inventory().groups,
      quantity: total(items),
      cancel: () => modal.close(),
      submit: () => {
        const next = removeGroup(
          inventory(),
          id,
          (document.getElementById('target') as HTMLSelectElement | null)?.value,
        )
        save(next, 'Grupo eliminado', () => ui.navigate('home'))
      },
    })
  }
  function edit(id?: string, selectNewGroup?: (id: string) => void, adding = false) {
    views.editor({
      group: group(id),
      remove: () => {
        if (!id) return
        modal.close()
        confirmGroupDeletion(id)
      },
      cancel: () => modal.close(),
      submit: () => {
        const name = (document.getElementById('title') as HTMLInputElement).value.trim()
        if (norm(name) === 'INVENTARIO GENERAL' && group(id)?.name !== name)
          return alert('Inventario general es el nombre reservado para todos los grupos.')
        if (!name || inventory().groups.some((g) => g.id !== id && norm(g.name) === norm(name)))
          return alert('Escribe un nombre único.')
        const next = structuredClone(inventory()),
          gid = id || crypto.randomUUID()
        const updated = {
          id: gid,
          name,
          energy: group(id)?.energy ?? {},
          ...groupSettings({
            kind: (document.getElementById('kind') as HTMLInputElement).value,
            format: (document.getElementById('deckFormat') as HTMLInputElement).value,
          }),
        }
        if (id) {
          const existing = next.groups.find((g) => g.id === id)!
          if ('format' in existing) Reflect.deleteProperty(existing, 'format')
          Object.assign(existing, updated)
        } else next.groups.push(updated)
        save(next, id ? 'Grupo actualizado' : 'Grupo creado', () => {
          if (selectNewGroup) {
            ui.refresh()
            selectNewGroup(gid)
          } else if (adding) ui.navigate('add', gid)
          else ui.refresh()
        })
      },
    })
  }
  function moveSelection(cards: Row[], completed: () => void, sourceGroup?: string) {
    if (inventory().groups.length < 2) return alert('Crea otro grupo para recibir las cartas.')
    const keys = new Set(cards.map((c) => c.key))
    const sources = inventory().rows.filter(
      (r) => keys.has(r.key) && (!sourceGroup || r.group === sourceGroup),
    )

    views.batch({
      groups: inventory().groups,
      exclude: sourceGroup,
      sources,
      cancel: () => modal.close(),
      transfer: (moves, dest) => {
        const next = transfer(inventory(), moves, dest)
        save(next, count(total(moves)) + ' → ' + group(dest)!.name, () => {
          ui.refresh()
          completed()
        })
      },
    })
  }

  function cardActions(source?: string): Omit<CardActions, 'open'> {
    return {
      move: (cards, done) => moveSelection(cards, done, source),
      adjust: (r) => {
        if (!store.getSnapshot().busy) adjust(r, true)
      },
      price: priceLine,
      change: (r, qty) => {
        if (store.getSnapshot().busy || !inventory().rows.includes(r)) return
        save(setQuantity(inventory(), r, qty), 'Cantidad actualizada', () => {
          ui.refreshCard(r, true)
        })
      },
    }
  }
  function cardAction(r: Row | undefined, step?: number, move = false) {
    if (!r || store.getSnapshot().busy) return
    if (!step) return adjust(r, move)
    const qty = r.qty + step
    if (
      !qty &&
      !confirm(
        '¿Retirar la última copia de ' + (r.name || r.code + ' ' + r.number) + ' de este grupo?',
      )
    )
      return
    const next = setQuantity(inventory(), r, qty)
    save(next, qty ? 'Cantidad actualizada: ' + qty : 'Última copia retirada', () => {
      ui.refreshCard(r)
    })
  }
  function showCard(r: CardWithLocations): ReturnType<Services['cardDialog']> {
    return {
      catalog,
      cardDetails,
      hasPrice: () => !!priceFor(r.key),
      adjust: (step, move) =>
        cardAction(
          rows(r.group).find((item) => item.key === r.key),
          step,
          move,
        ),
      price: (full) => priceLine(r.key, full),
      store: (pricing, fresh) => {
        const cached = savePrice(r.key, pricing, fresh)
        if (!cached) return false
        ui.prices()
        return true
      },
    }
  }

  function adjust(r: Row, move: boolean) {
    if (move && inventory().groups.length < 2)
      return alert('Crea otro grupo en PokéCabinet para mover copias.')
    views.adjust({
      card: r,
      groups: inventory().groups,
      rows: inventory().rows,
      move,
      cancel: () => modal.close(),
      submit: (n, destination, receive) => {
        if (!move && !n && !confirm('¿Retirar todas estas copias del inventario de este grupo?'))
          return
        const refresh = () => ui.refreshCard(r)
        if (receive) {
          save(exchangeCards(inventory(), r, receive, n), 'Cartas intercambiadas', refresh)
        } else if (move) {
          save(
            transfer(inventory(), [{ ...r, qty: n }], destination),
            'Copias trasladadas',
            refresh,
          )
        } else {
          save(setQuantity(inventory(), r, n), 'Cantidad actualizada', refresh)
        }
      },
    })
  }
  const cardLookupCatalog: CardLookupCatalog = {
    catalog,
    cardDetails,
    remember(key, card) {
      deckReview.capture(
        key,
        card,
        typeof card.image === 'string' && card.image.includes('/en/') ? 'en' : 'es-mx',
      )
      savePrice(key, card.pricing)
      return priceLine(key, true)
    },
  }
  function cardRegistrationProps(): ReturnType<Services['cardRegistration']> {
    return {
      source: cardLookupCatalog,
      onNewGroup: (select) => edit(undefined, select),
      onSubmit: submitCard,
    }
  }
  function submitCard(row: Row, reset: () => void) {
    const { next, addition, copies } = registerCard(inventory(), row)
    const message =
      '✓ ' +
      (row.qty === 1 ? 'Carta agregada' : count(row.qty) + ' agregadas') +
      ' a ' +
      group(row.group)!.name +
      ' · ' +
      (addition.name || row.code + ' ' + row.number) +
      ' · Total: ' +
      copies
    save(
      next,
      message,
      () => {
        ui.refresh()
        reset()
      },
      addition,
    )
  }
  function exportJSON(id = '') {
    const data = exportData(inventory(), id, deckReview)
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download =
      'PokéCabinet-' +
      (id ? 'Grupo-' + group(id)!.name.replace(/[^\p{L}\p{N} _-]/gu, '_') : 'Inventario') +
      '-' +
      data.exportedAt.slice(0, 10) +
      '.json'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    notify('JSON generado con ' + count(data.totalQuantity))
  }
}
