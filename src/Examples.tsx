import { useState } from 'react'
import { toggleTheme } from './theme'
import { QuantityControl } from './components/QuantityControl'
import { EnergyManager } from './features/energies/EnergyManager'
import { EnergySummary } from './features/energies/EnergySummary'
import { energyCount, type Energies, type EnergyType } from './features/energies/energyTypes'
import styles from './App.module.css'

function CardExample({
  name,
  initial,
  disabled = false,
}: {
  name: string
  initial: number
  disabled?: boolean
}) {
  const [quantity, setQuantity] = useState(initial)
  return (
    <article className={styles.card}>
      <strong>{name} este</strong>
      {quantity ? (
        <QuantityControl
          name={name}
          quantity={quantity}
          disabled={disabled}
          onChange={setQuantity}
        />
      ) : (
        <button onClick={() => setQuantity(initial)}>Restaurar copia</button>
      )}
    </article>
  )
}

function DeckExample({ name, cards, initial }: { name: string; cards: number; initial: Energies }) {
  const [energy, setEnergy] = useState(initial)
  const [editing, setEditing] = useState<EnergyType | 'all' | null>(null)
  const [saves, setSaves] = useState(0)
  const total = cards + energyCount(energy)
  const diff = 60 - total
  const amount = Math.abs(diff)
  const message =
    diff === 0
      ? 'Cantidad completa'
      : (diff > 0 ? (amount === 1 ? 'Falta ' : 'Faltan ') : amount === 1 ? 'Sobra ' : 'Sobran ') +
        amount +
        (amount === 1 ? ' carta' : ' cartas')
  return (
    <article className={styles.deck}>
      <h3>{name}</h3> this works?
      <small className={styles.badge} data-complete={diff === 0}>
        {total}/60 · {message}
      </small>
      <p>
        {cards} cartas registradas · Guardados: {saves}
      </p>
      <button onClick={() => setEditing('all')}>Administrar energías básicas</button>
      <EnergySummary energy={energy} onEdit={setEditing} />
      {editing && (
        <EnergyManager
          energy={energy}
          cards={cards}
          editing={editing === 'all' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={(next) => {
            setEnergy(next)
            setSaves((value) => value + 1)
            setEditing(null)
          }}
        />
      )}
    </article>
  )
}

export function Examples() {
  return (
    <main className={styles.panel}>
      <header>
        <h1>
          <img src="/poke-assets/mark.svg" width="42" alt="" />
          PokéCabinet
        </h1>
        <button onClick={toggleTheme}>Cambiar tema</button>
      </header>
      <p>
        Galería de pruebas ·{' '}
        <a href="https://coucat-c1433.web.app/">Abrir mi colección en PokéCabinet</a>
      </p>
      <h2>Ejemplos de cantidades</h2>
      <section className={styles.grid}>
        <CardExample name="Exploradora de las montañas de la región del norte" initial={1} />
        <CardExample name="Cantidad máxima" initial={999999999} />
        <CardExample name="Control deshabilitado" initial={4} disabled />
      </section>
      <h2>Mazos de prueba</h2>
      <section className={styles.grid}>
        <DeckExample name="Bosque" cards={48} initial={{ Planta: 8, Agua: 4 }} />
        <DeckExample name="Volcán" cards={45} initial={{ Fuego: 10 }} />
        <DeckExample
          name="Tormenta"
          cards={56}
          initial={{
            Planta: 1,
            Fuego: 1,
            Agua: 1,
            Rayo: 1,
            Psíquica: 1,
            Lucha: 1,
            Oscura: 1,
            Metálica: 1,
          }}
        />
      </section>
      <p>Datos ficticios. Al recargar se restauran los ejemplos.</p>
    </main>
  )
}
