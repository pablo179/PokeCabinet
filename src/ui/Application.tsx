import { Component, createRef, type ComponentProps } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { inventoryCards, type Inventory, type Group, type Row } from '../features/inventory/model'
import type { CardWithLocations } from '../features/inventory/filterCards'
import { valuation, type PriceLookup } from '../features/pricing/valuation'
import type { SessionStore, Identity, User } from '../services/sessionState'
import { observeAccount } from '../services/accountSession'
import { Account, Login, Navigation } from './AccountNavigation'
import { Home, GroupPage, InventoryPage, Estimate, type Actions } from './Screens'
import { CardRegistration } from './CardRegistration'
import { CardDialog } from './CardDialog'
import type { CardActions } from './Cards'
import { releaseDeck } from './mountViews'

function focusQuantity(key: string) {
  document
    .querySelector<HTMLButtonElement>('.cardActions[data-key="' + CSS.escape(key) + '"] [title]')
    ?.focus({ preventScroll: true })
}

type Page = Parameters<Actions['go']>[0]
type Route = { page: Page; groupId: string }
type CardDialogProps = ComponentProps<typeof CardDialog>
export type Services = {
  store: SessionStore
  identity: Identity
  priceFor: PriceLookup
  actions: (id: string, adding: boolean) => Omit<Actions, 'go'>
  cards: (source?: string) => Omit<CardActions, 'open'>
  cardRegistration: () => Pick<
    ComponentProps<typeof CardRegistration>,
    'source' | 'onNewGroup' | 'onSubmit'
  >
  review: (group: Group, items: Row[]) => void
  cardDialog: (card: CardWithLocations) => Omit<CardDialogProps, 'close' | 'locate' | 'card'>
}
type Content =
  { kind: 'message'; text: string } | { kind: 'login' } | { kind: 'inventory'; data: Inventory }
type State = { route: Route; content: Content; cardDialog: CardDialogProps | null }
const homeRoute: Route = { page: 'home', groupId: '' }

class Application extends Component<Services, State> {
  state: State = {
    route: homeRoute,
    content: { kind: 'message', text: 'Abriendo inventario…' },
    cardDialog: null,
  }
  private readonly notice = createRef<Notice>()
  notify(text: string) {
    this.notice.current?.show(text)
  }
  private get route() {
    return this.state.route
  }
  private change(content: Content, route: Route, cardDialog: CardDialogProps | null = null) {
    releaseDeck()
    flushSync(() => this.setState({ route, content, cardDialog }))
    if (content.kind === 'inventory' && route.page === 'group') {
      const group = content.data.groups.find((g) => g.id === route.groupId)!
      this.props.review(
        group,
        content.data.rows.filter((row) => row.group === group.id),
      )
    }
  }

  private user: User | null = null
  private epoch = 0
  private disconnect?: () => void
  get generation() {
    return this.epoch
  }
  start() {
    const { identity, store } = this.props
    const modal = document.getElementById('modal') as HTMLDialogElement
    const unsubscribe = store.subscribe((snapshot, changed) => {
      if (snapshot.error) {
        modal.close()
        this.change(
          {
            kind: 'message',
            text:
              'No se pudo abrir el inventario. Revisa los datos y los permisos. ' + snapshot.error,
          },
          homeRoute,
        )
        return
      }
      if (!snapshot.inventory) return
      if (!changed) {
        this.prices()
        return
      }
      if (this.state.content.kind === 'inventory' && modal.open) {
        modal.close()
        this.notify('El inventario cambió. Revisa las cantidades.')
      }
      this.refresh(this.route, null)
    })
    const stop = observeAccount(identity, store, (user) => {
      this.epoch++
      this.user = user
      modal.close()
      this.change(
        user
          ? { kind: 'message', text: 'Esperando conexión para cargar el inventario…' }
          : { kind: 'login' },
        homeRoute,
      )
    })
    this.disconnect = () => {
      unsubscribe()
      stop()
    }
  }
  componentWillUnmount() {
    this.disconnect?.()
  }
  navigate: Actions['go'] = (page, groupId = '') => {
    if (this.state.content.kind !== 'inventory' || this.props.store.getSnapshot().busy) return
    this.refresh({ page, groupId }, null)
    window.scrollTo(0, 0)
  }
  refresh = (route = this.route, cardDialog = this.state.cardDialog) => {
    const data = this.props.store.getSnapshot().inventory
    if (!data) return
    if (route.groupId && !data.groups.some((g) => g.id === route.groupId)) {
      route = route.page === 'add' && data.groups.length ? { page: 'add', groupId: '' } : homeRoute
    }
    const focused = document.activeElement?.closest<HTMLElement>('.cardActions')?.dataset.key
    this.change({ kind: 'inventory', data }, route, cardDialog)
    if (focused) focusQuantity(focused)
  }

  prices = () => {
    if (this.state.content.kind === 'inventory') this.forceUpdate()
  }
  private close = () => this.setState({ cardDialog: null })
  private locate = (key: string, id: string) => {
    this.navigate('group', id)
    const target = document.querySelector<HTMLButtonElement>(
      '#list .openCard[data-key="' + CSS.escape(key) + '"]',
    )
    target?.scrollIntoView({ block: 'center' })
    target?.focus({ preventScroll: true })
  }
  private open = (card: CardWithLocations) => {
    if (this.props.store.getSnapshot().busy) return
    this.setState({
      cardDialog: {
        ...this.props.cardDialog(card),
        card,
        close: this.close,
        locate: card.locations ? (id) => this.locate(card.key, id) : undefined,
      },
    })
  }
  refreshCard = (card: Row, restoreFocus = false) => {
    const focus = restoreFocus && document.activeElement === document.body
    const cardDialog = this.state.cardDialog
    const updated = this.props.store
      .getSnapshot()
      .inventory?.rows.find((r) => r.group === card.group && r.key === card.key)
    this.refresh(this.route, !cardDialog ? null : updated ? { ...cardDialog, card: updated } : null)
    if (focus) focusQuantity(card.key)
  }
  private add = () => {
    const number = this.route.page === 'add' && document.getElementById('number')
    if (number) number.focus()
    else this.navigate('add', this.route.groupId)
  }
  private page(data: Inventory) {
    const { page, groupId } = this.route
    const actions = { ...this.props.actions(groupId, page === 'add'), go: this.navigate }
    const cardActions = {
      ...this.props.cards(page === 'group' ? groupId : undefined),
      open: this.open,
    }
    if (page === 'add' && data.groups.length)
      return (
        <CardRegistration
          {...this.props.cardRegistration()}
          state={data}
          destination={groupId || data.prefs.group}
          actions={cardActions}
          onCancel={() => (groupId ? this.navigate('group', groupId) : this.navigate('home'))}
        />
      )
    const global = page !== 'group'
    const items = global ? data.rows : data.rows.filter((row) => row.group === groupId)
    const shared = this.props.store.getSnapshot().value
    const value = (global && shared) || valuation(items, data.rev, this.props.priceFor)
    const estimate = (
      <Estimate
        value={value}
        global={global}
        shared={!!shared}
        stale={global && !!shared && value.rev !== data.rev}
      />
    )
    if (page === 'inventory')
      return (
        <InventoryPage
          state={data}
          items={inventoryCards(data)}
          cardActions={cardActions}
          location={this.locate}
          back={() => this.navigate('home')}
          estimate={estimate}
        />
      )
    if (page === 'group')
      return (
        <GroupPage
          key={groupId}
          group={data.groups.find((g) => g.id === groupId)!}
          items={items}
          cardActions={cardActions}
          actions={actions}
          estimate={estimate}
        />
      )
    return <Home state={data} adding={page === 'add'} actions={actions} estimate={estimate} />
  }
  render() {
    const { content, cardDialog } = this.state
    return (
      <>
        {createPortal(
          <Account identity={this.props.identity} store={this.props.store} user={this.user} />,
          document.querySelector('aside')!,
        )}
        {content.kind === 'message' ? (
          content.text
        ) : content.kind === 'login' ? (
          <Login signIn={this.props.identity.signIn} preview={this.props.identity.preview} />
        ) : (
          this.page(content.data)
        )}
        {content.kind === 'inventory' &&
          createPortal(
            <Navigation
              adding={this.route.page === 'add'}
              home={() => this.navigate('home')}
              add={this.add}
            />,
            document.querySelector('nav')!,
          )}
        {cardDialog && <CardDialog {...cardDialog} />}
        <Notice ref={this.notice} />
      </>
    )
  }
}
class Notice extends Component {
  state = { text: '' }
  private timer?: number
  show(text: string) {
    clearTimeout(this.timer)
    this.setState({ text })
    this.timer = window.setTimeout(() => this.setState({ text: '' }), 3600)
  }
  componentWillUnmount() {
    clearTimeout(this.timer)
  }
  render() {
    return createPortal(this.state.text, document.getElementById('toast')!)
  }
}
export function createApplication(services: Services) {
  const ref = createRef<Application>()
  const root = createRoot(document.getElementById('app')!)
  flushSync(() => root.render(<Application ref={ref} {...services} />))
  const application = ref.current!
  application.start()
  return application
}
