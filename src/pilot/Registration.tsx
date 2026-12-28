import type { Inventory } from '../features/inventory/model'
export function Registration({ state, destination }: { state: Inventory; destination?: string }) {
  return (
    <div className="entryLayout">
      <section
        id="destinationPanel"
        className="stack"
        aria-label="Cartas del grupo de destino"
      ></section>
      <form className="box" id="entry">
        <div className="row">
          <h1 style={{ margin: '0' }}>Agregar carta</h1>
          <button type="button" id="return">
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
            Volver
          </button>
        </div>
        <div className="row">
          <label style={{ flex: '1' }}>
            Grupo de destino
            <select id="dest" defaultValue={destination}>
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" id="new" style={{ alignSelf: 'end' }}>
            ＋ Grupo
          </button>
        </div>
        <div className="pair">
          <label>
            Expansión
            <input
              required
              id="code"
              autoComplete="off"
              aria-controls="suggestions"
              aria-expanded="false"
              maxLength={24}
              placeholder="MEG"
              defaultValue={state.prefs.code}
              autoCapitalize="characters"
            />
          </label>
          <label>
            Número
            <input
              required
              id="number"
              inputMode="numeric"
              maxLength={24}
              placeholder="076/132"
              autoComplete="off"
            />
          </label>
        </div>
        <div id="suggestions" hidden></div>
        <small>Escribe 076 o 076132. La barra se añade sola.</small>
        <small id="lookup" role="status"></small>
        <label>
          Nombre (opcional)
          <input id="name" maxLength={100} placeholder="Riolu" />
        </label>

        <label htmlFor="qty">Cantidad</label>
        <div className="stepper">
          <button type="button" id="less" aria-label="Restar una copia">
            −
          </button>
          <input
            type="number"
            inputMode="numeric"
            required
            min="1"
            max="999999"
            defaultValue="1"
            id="qty"
          />
          <button type="button" id="more" aria-label="Sumar una copia">
            +
          </button>
        </div>
        <div role="status" id="warning"></div>
        <button className="primary" id="submit">
          Guardar carta
        </button>
      </form>
    </div>
  )
}
