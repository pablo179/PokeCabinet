import { useEffect, useRef, useState } from 'react'
import { Modal } from '../components/Modal'
type InstallEvent = Event & { prompt: () => Promise<void> }
function installed() {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone
  )
}
function Installation({ close }: { close: () => void }) {
  return (
    <Modal title="Instalar PokéCabinet" onCancel={close}>
      <p>
        <b>iPhone o iPad</b>
        <br />
        En Safari, pulsa Compartir y selecciona Agregar a inicio. Activa Abrir como app web si
        aparece.
      </p>
      <p>
        <b>Android</b>
        <br />
        En Chrome, abre el menú ⋮ y pulsa Agregar a la pantalla principal e Instalar.
      </p>
      <p>Inicia sesión con la misma cuenta de Google en cada dispositivo.</p>
      <button className="primary" onClick={close}>
        Entendido
      </button>
    </Modal>
  )
}
export function Header() {
  const [standalone, setInstalled] = useState(installed)
  const [instructions, setInstructions] = useState(false)
  const event = useRef<InstallEvent | null>(null)
  useEffect(() => {
    function beforeInstall(e: Event) {
      e.preventDefault()
      event.current = e as InstallEvent
    }
    function done() {
      event.current = null
      setInstalled(true)
      setInstructions(false)
    }
    window.addEventListener('beforeinstallprompt', beforeInstall)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  async function install() {
    const request = event.current
    event.current = null
    if (request) {
      try {
        await request.prompt()
        return
      } catch {
        /* El permiso del navegador puede expirar. */
      }
    }
    setInstructions(true)
  }
  return (
    <>
      <span className="brand">
        <img src="./poke-assets/mark.svg" alt="" />
        PokéCabinet
      </span>
      <div className="headerActions">
        <button type="button" id="themeToggle" aria-label="Cambiar tema">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path className="moon" d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z" />
            <g className="sun">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
            </g>
          </svg>
        </button>
        <button
          id="installApp"
          hidden={standalone}
          onClick={install}
          title="Instalar app"
          aria-label="Instalar app PokéCabinet"
        >
          <span>Instalar app</span>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            aria-hidden="true"
          >
            <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
          </svg>
        </button>
      </div>
      {instructions && <Installation close={() => setInstructions(false)} />}
    </>
  )
}

export interface SyncStatus {
  preview?: boolean
  email?: string
  signedIn: boolean
  error: string
  pending: boolean
  busy: boolean
  fromCache: boolean
  logout: () => void
}
export function Account({
  preview,
  email,
  signedIn,
  error,
  pending,
  busy,
  fromCache,
  logout,
}: SyncStatus) {
  return (
    <>
      <small
        id="offline"
        role="status"
        data-state={
          error
            ? 'error'
            : pending || !navigator.onLine
              ? 'waiting'
              : busy || fromCache
                ? 'busy'
                : 'synced'
        }
      >
        {preview
          ? 'Vista previa · Datos locales'
          : error ||
            (!signedIn
              ? ''
              : busy
                ? 'Guardando…'
                : pending
                  ? 'Cambios pendientes de sincronizar'
                  : !navigator.onLine
                    ? 'Sin conexión · Inventario en caché'
                    : fromCache
                      ? 'Conectando con Firestore…'
                      : '● Sincronizado')}
      </small>
      <details key={email} id="profile" hidden={!signedIn}>
        <summary>Cuenta</summary>
        <div className="stack">
          <b id="account">{email}</b>
          <button id="logout" onClick={logout}>
            {preview ? 'Salir y reiniciar demo' : 'Cerrar sesión'}
          </button>
        </div>
      </details>
    </>
  )
}
export function Navigation() {
  return (
    <>
      <button id="home">▦ PokéCabinet</button>
      <button className="add" id="add">
        ＋ Agregar carta
      </button>
    </>
  )
}
export function Login({ signIn, preview }: { signIn: () => void; preview?: boolean }) {
  if (preview)
    return (
      <section className="welcome">
        <div className="cover">
          <img className="deckArt" src="./poke-assets/mark.svg" alt="" />
        </div>
        <div className="welcomeBody">
          <h1>Vista previa de PokéCabinet</h1>
          <p>
            Explora una colección ficticia. Los cambios se guardan solo en este navegador y se
            borran al salir de la demo.
          </p>
          <button id="signin" onClick={signIn}>
            Abrir inventario de prueba
          </button>
          <small>Usa solo datos ficticios. Esta vista no requiere tu cuenta de Google.</small>
        </div>
      </section>
    )
  return (
    <section className="welcome">
      <div className="cover">
        <img className="deckArt" src="./poke-assets/mark.svg" alt="" />
      </div>
      <div className="welcomeBody">
        <h1>Tu colección de cartas</h1>
        <p>
          Organiza tus grupos y consulta dónde está cada copia, desde el celular o la computadora.
        </p>
        <button id="signin" onClick={signIn}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12h-9" stroke="#4285f4" strokeWidth="4" />
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="#4285f4"
              strokeWidth="4"
              strokeDasharray="8 50"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="#34a853"
              strokeWidth="4"
              strokeDasharray="15 45"
              transform="rotate(49 12 12)"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="#fbbc05"
              strokeWidth="4"
              strokeDasharray="9 51"
              transform="rotate(143 12 12)"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="#ea4335"
              strokeWidth="4"
              strokeDasharray="17 43"
              transform="rotate(200 12 12)"
            />
          </svg>
          Continuar con Google
        </button>
        <small>
          Usa un dispositivo de confianza. PokéCabinet conserva una copia local para consultar tus
          cartas sin conexión.
        </small>
      </div>
    </section>
  )
}
