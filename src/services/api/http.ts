type RequestOptions = {
  signal: AbortSignal
  cache?: RequestCache
  query?: Record<string, string>
}

// Cada controlador interpreta el JSON según el contrato de su proveedor.
export function createJsonClient(baseUrl: string, request: typeof fetch = globalThis.fetch) {
  const base = new URL(baseUrl)
  return async function get(
    path: string,
    { signal, cache = 'no-store', query }: RequestOptions,
  ): Promise<unknown> {
    signal.throwIfAborted()
    const url = new URL(path, base)
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname))
      throw Error('Ruta de API inválida')
    if (query) url.search = new URLSearchParams(query).toString()
    const response = await request(url.href, { signal, credentials: 'omit', cache })
    if (response.status === 404) return null
    if (!response.ok) throw Error('HTTP ' + response.status)
    const data: unknown = await response.json()
    signal.throwIfAborted()
    if (data === null) throw Error('Respuesta JSON vacía')
    return data
  }
}

export function deadline(ms: number, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(ms)
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}
