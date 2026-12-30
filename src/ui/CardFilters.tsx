import { total } from '../features/inventory/model'
import type { SearchOptions } from '../features/inventory/filterCards'

type Props = {
  codes: string[]
  options: SearchOptions
  apply: (patch: SearchOptions) => void
  summary?: string
}
export function CardFilters({ codes, options, apply, summary }: Props) {
  return (
    <>
      <div className="pair">
        <label>
          Expansión
          <select
            id="filter-code"
            value={options.code ?? ''}
            onChange={(e) => apply({ code: e.currentTarget.value })}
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
            value={options.order ?? 'name'}
            onChange={(e) => apply({ order: e.currentTarget.value })}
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
        <small id="matches" role="status">
          {summary}
        </small>
        <button id="resetView" className="plain" onClick={() => apply({ query: '', code: '' })}>
          Limpiar filtros
        </button>
      </div>
    </>
  )
}
export function matchSummary(result: { r: { qty: number } }[], data: { qty: number }[]) {
  const copies = result.reduce((sum, { r }) => sum + r.qty, 0)
  return copies + (copies === 1 ? ' carta' : ' cartas') + ' de ' + total(data)
}
