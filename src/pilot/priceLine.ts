import type { createPrices } from '../features/pricing/prices.ts'

type Prices = ReturnType<typeof createPrices>

export function createPriceLine(priceFor: Prices['priceFor'], rates: Prices['rates']) {
  const mxFormat = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  return function priceLine(key: string, full = false): string {
    const price = priceFor(key)
    if (!price) return 'Sin precio de referencia'

    const label = '≈ $' + mxFormat.format(price.cents / 100) + ' MXN por copia'
    if (!full) return label

    const source = price.unit === 'USD' ? 'TCGplayer' : 'Cardmarket'
    return `${label} · ${source} ${price.amount} ${price.unit} × ${rates[price.unit]} MXN (tasa fija de referencia 2025)`
  }
}
