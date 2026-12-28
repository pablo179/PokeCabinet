const rates = { USD: 19.21, EUR: 21.71 }

type Unit = keyof typeof rates
type Price = { cents: number; unit: Unit; amount: number }

export function createPrices(
  onChange: (key: string, refresh: boolean) => void,
  onStorageError: () => void,
) {
  const priceCache = new Map<string, Price>()
  function priceFor(key: string) {
    if (!priceCache.has(key)) {
      try {
        const p = JSON.parse(localStorage.getItem('cartadex.price.' + key) ?? 'null')
        if (
          p &&
          Number.isFinite(p.amount) &&
          p.amount > 0 &&
          Number.isSafeInteger(p.cents) &&
          p.cents > 0 &&
          ['USD', 'EUR'].includes(p.unit)
        )
          priceCache.set(key, p)
      } catch {
        return undefined
      }
    }
    return priceCache.get(key)
  }
  function savePrice(key: string, input: unknown, refresh = false) {
    const saved = priceFor(key)
    if (saved && !refresh) return saved
    if (!input || typeof input !== 'object') return
    const pricing = input as {
      tcgplayer?: Record<string, { marketPrice?: number }> & { unit: string }
      cardmarket?: Record<string, unknown>
    }
    const tcg = pricing.tcgplayer,
      cm = pricing.cardmarket
    const options: [unknown, Unit][] = []
    if (tcg?.unit === 'USD') {
      for (const finish of ['normal', 'holofoil', 'reverse-holofoil', ...Object.keys(tcg)]) {
        options.push([tcg[finish]?.marketPrice, 'USD'])
      }
    }
    if (cm?.unit === 'EUR')
      options.push([cm.avg, 'EUR'], [cm.trend, 'EUR'], [cm['avg-holo'], 'EUR'])
    for (const [amount, unit] of options) {
      if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) continue
      const p = { cents: Math.round(amount * rates[unit] * 100), amount, unit }
      if (!Number.isSafeInteger(p.cents) || p.cents <= 0) continue
      priceCache.set(key, p)
      try {
        localStorage.setItem('cartadex.price.' + key, JSON.stringify(p))
      } catch {
        onStorageError()
      }
      onChange(key, refresh)
      return p
    }
  }

  return { priceFor, savePrice, rates }
}
