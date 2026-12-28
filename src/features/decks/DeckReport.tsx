import type { analyze } from './analyze'

export interface DeckReportProps {
  report: ReturnType<typeof analyze>
  busy: boolean
  progress: string
  onRefresh: () => Promise<void>
}

export function DeckReport({ report, busy, progress, onRefresh }: DeckReportProps) {
  const { errors, warnings, checks, composition, total, oldestLookup, format } = report
  const counts = [
    errors ? errors + (errors === 1 ? ' error' : ' errores') : '',
    warnings ? warnings + (warnings === 1 ? ' aviso' : ' avisos') : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const problems = checks
    .filter((check) => check.status !== 'ok')
    .sort((a, b) => Number(a.status === 'warning') - Number(b.status === 'warning'))
  return (
    <>
      <details id="deckChecks">
        <summary>
          Validación{' '}
          <span className={'tag ' + (errors ? 'error' : warnings ? 'warning' : 'ok')}>
            {counts || 'Sin incidencias'}
          </span>
        </summary>
        <div className="report">
          <button
            type="button"
            className="primary"
            id="runReview"
            disabled={busy}
            onClick={onRefresh}
          >
            Actualizar validación
          </button>
          <small id="reviewProgress" role="status">
            {progress}
          </small>
          <div id="reviewRows" aria-busy={busy}>
            {problems.map(({ rule, status, message }, index) => (
              <div className="check" key={rule + index}>
                <b className={status}>{status === 'error' ? 'Error' : 'Revisar'}</b>
                <div>
                  <strong>{rule}</strong>
                  <br />
                  {message}
                </div>
              </div>
            ))}
            {oldestLookup && (
              <small>
                Consulta más antigua: {new Date(oldestLookup).toLocaleDateString('es-MX')}
              </small>
            )}
          </div>
          <small>
            Revisión orientativa. Las excepciones impresas y las erratas pueden cambiar el
            resultado.{' '}
            {format ? (
              <>
                <a
                  href="https://www.pokemon.com/us/pokemon-tcg-banned-card-list/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Prohibiciones
                </a>{' '}
                y reglas locales del 23/12/2026. Actualizar consulta TCGdex, sin cambiar la lista
                local.
              </>
            ) : (
              'El juego informal omite rotación y prohibiciones.'
            )}
          </small>
        </div>
      </details>
      <details id="composition">
        <summary>Composición del mazo</summary>
        <div className="report">
          {Object.entries(composition)
            .filter(
              ([name, n]) =>
                n || !['Otros Pokémon', 'Otros Entrenadores', 'Sin clasificar'].includes(name),
            )
            .map(([name, n]) => (
              <div key={name} className="row">
                <span>{name}</span>
                <b>{n}</b>
              </div>
            ))}
          <div className="row total">
            <strong>Total</strong>
            <b>{total}</b>
          </div>
        </div>
      </details>
    </>
  )
}
