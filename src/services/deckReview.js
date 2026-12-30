import { cardKey, norm } from '../features/inventory/model.ts'
import { analyze as analyzeDeck } from '../features/decks/analyze.ts'
import { specialFlags } from '../features/decks/specialFlags.ts'

const count = (n) => n + ' carta' + (n === 1 ? '' : 's')
const deckFormats = { standard: 'Estándar', expanded: 'Expandido' }
// https://www.pokemon.com/us/pokemon-tcg-banned-card-list/ · 2026-12-23
const bans = {
  standard: {},
  expanded: {
    NVI: ['67'],
    DEX: ['110', '62'],
    UNB: ['165', '178', '78'],
    BKP: ['98', '98A', '98B', '109'],
    CEC: ['83', '194', '265'],
    FLI: ['83'],
    RCL: ['22', '165', '207'],
    SHF: ['SV13'],
    ASR: ['TG2'],
    SWSH: ['22'],
    AOR: ['74', '75', '75A'],
    PLF: ['101', '115'],
    HIF: ['58', '68', '60'],
    PHF: ['99', '118'],
    SLG: ['45'],
    SMP: ['85'],
    PRC: ['133', '158'],
    EVS: ['83', '185', '186'],
    FLF: ['23'],
    UPR: ['114'],
    XY: ['124'],
    GEN: ['71'],
    UNM: ['206', '206A', '253'],
    ROS: ['77', '77A', '106'],
    LOT: ['90', '91'],
  },
}
function bannedPrint(r, format) {
  let code = norm(r.code || ''),
    number = norm(r.number || '').split('/')[0]
  if (code === 'SHF:SV') {
    code = 'SHF'
    number = 'SV' + number.replace(/^SV/, '')
  }
  if (code === 'ASR:TG') {
    code = 'ASR'
    number = 'TG' + number.replace(/^TG/, '')
  }
  if (['SWSH', 'SWP', 'PR-SW', 'SWSHP'].includes(code)) {
    code = 'SWSH'
    number = number.replace(/^SWSH/, '')
  }
  if (['SM', 'SMP', 'PR-SM'].includes(code)) {
    code = 'SMP'
    number = number.replace(/^SM/, '')
  }
  number = number.replace(/^([A-Z]*)0+(?=\d)/, '$1')
  return bans[format][code]?.includes(number) === true
}

// Reglas para construcción de mazos. Los datos de la API son indicios por impresión.
export function createDeckReview({
  catalog,
  renderDeck,
  getContainer = () => globalThis.document.getElementById('deckReview'),
  storage = undefined,
  navigator = globalThis.navigator,
}) {
  const retryAfter = new Map(),
    stored = new Map(),
    namespace = 'cartadex.rules.v1.'
  const marks = ['H', 'I', 'J']
  const rulesDate = '2026-12-23'
  function read(key) {
    if (!stored.has(key)) {
      try {
        const item = JSON.parse((storage ?? globalThis.localStorage).getItem(namespace + key))
        if (item?.id && item.category) stored.set(key, item)
      } catch {
        /* Sin almacenamiento se conserva la caché en memoria. */
      }
    }
    return stored.get(key)
  }
  function write(key, item) {
    stored.set(key, item)
    try {
      ;(storage ?? globalThis.localStorage).setItem(namespace + key, JSON.stringify(item))
    } catch {
      /* Sin almacenamiento se conserva la caché en memoria. */
    }
  }
  function metadata(card, language) {
    const {
      id,
      name,
      category,
      stage,
      trainerType,
      energyType,
      rarity,
      suffix,
      regulationMark,
      evolveFrom,
      legal,
    } = card
    const flags = specialFlags(card)
    return {
      id,
      name,
      language,
      category,
      stage,
      trainerType,
      energyType,
      rarity,
      suffix,
      regulationMark,
      evolveFrom,
      legal,
      flags,
      checkedAt: new Date().toISOString(),
    }
  }
  function capture(key, card, language) {
    if (!card?.category || !card.set?.id || !card.name) return
    const previous = read(key)
    if (!previous || (previous.language !== 'en' && language === 'en'))
      write(key, metadata(card, language))
  }
  function eligibility(m, format) {
    if (!m) return 'unknown'
    const legal = m.legal?.[format]
    if (format === 'standard' && m.regulationMark) {
      if (/^[A-G]$/.test(m.regulationMark)) return legal === true ? 'conflict' : 'out'
      if (marks.includes(m.regulationMark) && legal === false) return 'conflict'
    }
    return legal === true ? 'in' : legal === false ? 'out' : 'unknown'
  }

  function analyze(g, items) {
    return analyzeDeck(g, items, { read, eligibility, bannedPrint, deckFormats, count, rulesDate })
  }
  const clean = (text) => norm(text || '').replace(/[’‘]/g, "'")
  // Solo el servicio conoce el resultado de la búsqueda y el texto de las impresiones.
  // Una consulta fallida no confirma que falten reimpresiones. Una coincidencia requiere revisión.
  async function reprints(card, format, get) {
    const list = await get(
      'cards?name=' + encodeURIComponent('eq:' + card.name) + '&legal.' + format + '=true',
    )
    if (!Array.isArray(list)) throw Error()
    const candidates = list
      .filter((c) => c.id !== card.id && clean(c.name) === clean(card.name))
      .map((c) => c.id)
    const info = { candidates: candidates.slice(0, 4), complete: true }
    if (card.category === 'Pokemon' || !card.effect) return info
    for (const id of info.candidates) {
      const other = await get('cards/' + encodeURIComponent(id))
      if (
        other &&
        other.legal?.[format] === true &&
        clean(other.name) === clean(card.name) &&
        other.category === card.category &&
        other.trainerType === card.trainerType &&
        other.energyType === card.energyType &&
        clean(other.effect) === clean(card.effect) &&
        metadata(other, 'en').flags.join() === metadata(card, 'en').flags.join()
      ) {
        info.equivalent = id
        break
      }
    }
    return info
  }
  function resolved(m, format) {
    return (
      m?.language === 'en' &&
      (!format || eligibility(m, format) !== 'out' || m.reprints?.[format]?.complete)
    )
  }
  async function update(r, format, get) {
    const [num, denom] = r.number.split('/')
    const old = read(r.key)
    let card
    if (old?.id) card = await get('cards/' + encodeURIComponent(old.id))
    if (!card) {
      let sets = await get('sets?abbreviation.official=' + encodeURIComponent('eq:' + r.code))
      if (denom) sets = sets?.filter((s) => Number(denom) === s.cardCount?.official)
      if (sets?.length !== 1) throw Error()
      const path = 'sets/' + encodeURIComponent(sets[0].id) + '/'
      for (const n of new Set([num, num.replace(/^0+(?=\d)/, ''), num.toLowerCase()])) {
        card = await get(path + encodeURIComponent(n))
        if (card) break
      }
    }
    if (
      !card?.name ||
      !card.category ||
      cardKey(r.code, norm(card.localId)) !== r.key ||
      (denom && card.set?.cardCount?.official && Number(denom) !== card.set.cardCount.official)
    )
      throw Error()
    const m = metadata(card, 'en')
    m.reprints = { ...old?.reprints }
    if (format && eligibility(m, format) === 'out' && !bannedPrint(r, format)) {
      try {
        m.reprints[format] = await reprints(card, format, get)
      } catch (e) {
        if (!old) write(r.key, m)
        throw e
      }
    }
    write(r.key, m)
  }
  function mount(g, items) {
    const container = getContainer()
    if (!container) return
    let report = analyze(g, items)
    const { format } = report
    let busy = false
    const onRefresh = () => run(true)
    function render(progress) {
      renderDeck(container, { report, busy, progress, onRefresh })
    }
    async function run(force) {
      if (busy) return
      const pending = items.filter(
        (r) =>
          force ||
          (!resolved(read(r.key), format) &&
            !(format && read(r.key)?.language === 'en' && bannedPrint(r, format))),
      )
      const queue = pending.filter((r) => force || !(retryAfter.get(r.key) > Date.now()))
      if (!navigator.onLine) {
        return render('Sin conexión. Se usan los datos guardados.')
      }
      if (!queue.length) {
        return render(
          pending.length
            ? 'Algunas consultas fallaron. Pulsa Actualizar validación para reintentar.'
            : items.length
              ? 'Datos locales disponibles.'
              : 'Agrega cartas para consultar TCGdex.',
        )
      }
      busy = true
      let done = 0,
        failed = 0
      const requests = new Map()
      const get = (path) => {
        if (!requests.has(path)) {
          const controller = new globalThis.AbortController()
          const timeout = globalThis.setTimeout(() => controller.abort(), 9000)
          requests.set(
            path,
            catalog('en/' + path, controller.signal, true).finally(() =>
              globalThis.clearTimeout(timeout),
            ),
          )
        }
        return requests.get(path)
      }
      const size = queue.length
      function showProgress() {
        render('Consultando fichas: ' + done + '/' + size)
      }
      showProgress()
      async function worker() {
        while (queue.length && container.isConnected && navigator.onLine) {
          const r = queue.shift()
          try {
            await update(r, format, get)
            retryAfter.delete(r.key)
          } catch {
            failed++
            retryAfter.set(r.key, Date.now() + 60000)
          }
          done++
          if (container.isConnected) {
            if (done % 5 === 0) report = analyze(g, items)
            showProgress()
          }
        }
      }
      await Promise.all([worker(), worker(), worker()])
      if (!container.isConnected) return
      busy = false
      failed += queue.length + pending.length - size
      report = analyze(g, items)
      render(
        failed
          ? 'Sin actualizar: ' +
              failed +
              ' de ' +
              pending.length +
              '. Se conservan las fichas anteriores si existen.'
          : 'Se actualizaron ' + done + ' fichas.',
      )
    }
    return run(false)
  }
  return { analyze, mount, read, capture }
}
