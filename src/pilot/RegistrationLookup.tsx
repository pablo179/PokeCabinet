import { useEffect, useState } from 'react'
import { lookupPrinting, type RegistrationCatalog } from '../services/registrationLookup'
import { cardKey } from '../features/inventory/model'

type Result = Awaited<ReturnType<typeof lookupPrinting>>
type Match = Extract<Result, { card: unknown }>
type Props = {
  source: RegistrationCatalog
  code: string
  printed: string
  onName: (name: string) => void
}

export function RegistrationLookup({ source, code, printed, onName }: Props) {
  const [result, setResult] = useState<(Match & { price: string }) | null>(null)
  const [message, setMessage] = useState('Buscando en TCGdex…')
  const key = cardKey(code, printed)
  const [image, setImage] = useState<'pending' | 'ready' | 'failed'>('pending')
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const failed = () =>
      setMessage('No se pudo consultar TCGdex. Puedes registrar la carta manualmente.')
    let timeout: ReturnType<typeof setTimeout>
    const delayed = setTimeout(async () => {
      timeout = setTimeout(() => {
        controller.abort()
        failed()
      }, 8000)
      try {
        const match = await lookupPrinting(source, code, printed, signal)
        if (signal.aborted) return
        if ('message' in match) return setMessage(match.message)
        const price = source.remember(key, match.card)
        onName(match.name)
        setResult({ ...match, price })
      } catch {
        if (!signal.aborted) failed()
      } finally {
        clearTimeout(timeout)
      }
    }, 400)
    return () => {
      clearTimeout(delayed)
      clearTimeout(timeout)
      controller.abort()
    }
  }, [source, code, printed, key, onName])

  return (
    <small id="lookup" role="status">
      {result ? (
        <>
          {result.image && image !== 'failed' && (
            <img
              src={result.image}
              hidden={image !== 'ready'}
              crossOrigin="anonymous"
              alt={'Vista previa de ' + result.name}
              onLoad={() => setImage('ready')}
              onError={() => setImage('failed')}
            />
          )}
          <span>
            <strong>{result.name}</strong>
            {result.expansion}
            <br />
            {result.printed}
            <small className="unitPrice" data-key={key}>
              {result.price}
            </small>
            {(!result.image || image === 'failed') && (
              <>
                <br />
                Imagen no disponible
              </>
            )}
          </span>
        </>
      ) : (
        message
      )}
    </small>
  )
}
