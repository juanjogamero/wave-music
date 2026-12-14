import { personal } from './client.ts'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ChevronLeft, LockKeyhole } from 'lucide-react'
import './style.css'
import { api, token, live, forget } from './client.ts'
import { Brand, Waves } from './ui.tsx'
import { App } from './App.tsx'
import type { Data } from './context.ts'
function Access({ access }: { access: () => void }) {
  const frag = location.hash.slice(1).split('/')
  const [tab, setTab] = useState(['register', 'reset'].includes(frag[0]) ? frag[0] : 'login'),
    [problem, setProblem] = useState(''),
    [busy, setBusy] = useState(false)
  const [code] = useState(frag[1] || '')
  useEffect(() => {
    if (frag[0] === 'register' || frag[0] === 'reset') history.replaceState(null, '', location.pathname)
  }, [])
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      const r = await api('auth/' + tab, Object.fromEntries(new FormData(e.currentTarget)))
      sessionStorage.setItem('wave.auth', r.token)
      access()
    } catch (e) {
      setProblem((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="access">
      <section className="poster">
        <Brand />
        <Waves />
        <div className="slogan">
          <h1>
            Tu música.
            <br />
            Tu círculo.
          </h1>
          <p>Escucha, descubre y comparte en privado.</p>
        </div>
      </section>
      <div className="login">
        <div className="mobileBrand">
          <Brand />
        </div>
        <form onSubmit={submit} className="stack">
          <div>
            <div className="eyebrow flex gap-2 items-center">
              <LockKeyhole size={14} /> Acceso privado
            </div>
            <h1>
              {tab === 'login'
                ? 'Iniciar sesión'
                : tab === 'register'
                  ? 'Crea tu cuenta'
                  : 'Recupera tu cuenta'}
            </h1>
          </div>
          {tab === 'reset' && (
            <p>Pide al administrador un código temporal por un canal privado. Caduca en 30 minutos.</p>
          )}
          {tab === 'register' && (
            <label>
              Tu nombre
              <input
                required
                name="name"
                autoComplete="nickname"
                maxLength={70}
                placeholder="Nombre visible"
              />
            </label>
          )}
          <label>
            Correo electrónico
            <input name="email" placeholder="tu@correo.com" required type="email" autoComplete="email" />
          </label>
          {tab !== 'login' && (
            <label>
              {tab === 'reset' ? 'Código de recuperación' : 'Código de invitación'}
              <input
                name="token"
                autoComplete="off"
                type="password"
                defaultValue={code}
                required
                minLength={30}
              />
            </label>
          )}
          <label>
            {tab === 'login' ? 'Contraseña' : 'Nueva contraseña'}
            <input
              name="password"
              type="password"
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              placeholder="Mínimo 10 caracteres"
              required
              minLength={10}
              maxLength={128}
            />
          </label>
          {problem && <p role="alert">{problem}</p>}
          <button type="submit" className="btn accent">
            {busy
              ? 'Un momento…'
              : tab === 'login'
                ? 'Entrar'
                : tab === 'register'
                  ? 'Crear cuenta'
                  : 'Cambiar contraseña'}
            <ArrowRight size={18} />
          </button>
          {tab === 'login' ? (
            <>
              <button
                type="button"
                className="subtle"
                onClick={() => {
                  setProblem('')
                  setTab('reset')
                }}
              >
                He olvidado mi contraseña
              </button>
              <hr />
              <button
                type="button"
                className="btn outline"
                onClick={() => {
                  setProblem('')
                  setTab('register')
                }}
              >
                Tengo una invitación
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setProblem('')
                setTab('login')
              }}
            >
              <ChevronLeft size={17} /> Volver a iniciar sesión
            </button>
          )}
        </form>
      </div>
    </main>
  )
}
function Root() {
  const [active, setActive] = useState(personal || !!token()),
    [data, setData] = useState<Data>(),
    [problem, setProblem] = useState('')
  const [online, setOnline] = useState(navigator.onLine),
    [update, setUpdate] = useState<ServiceWorker>()
  const [refresh] = useState(() => {
    let fetching: Promise<void> | undefined,
      again = false
    return function load(): Promise<void> {
      if (fetching) {
        again = true
        return fetching
      }
      fetching = (async () => {
        do {
          again = false
          try {
            setData(await api<Data>('state'))
            setProblem('')
          } catch (e) {
            setProblem((e as Error).message)
          }
        } while (again)
      })().finally(() => {
        fetching = undefined
      })
      return fetching
    }
  })
  useEffect(() => {
    if (!active) return
    void refresh()
    return live(refresh)
  }, [active, refresh])
  useEffect(() => {
    const change = () => setOnline(navigator.onLine)
    window.addEventListener('offline', change)
    window.addEventListener('online', change)
    let checkUpdate: (() => void) | undefined
    let cancelled = false
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register(import.meta.env.BASE_URL + 'sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          if (cancelled) return
          checkUpdate = () => { if (navigator.onLine) void reg.update().catch(() => {}) }
          window.addEventListener('focus', checkUpdate)
          window.addEventListener('online', checkUpdate)
          checkUpdate()
          if (reg.waiting) setUpdate(reg.waiting)
          reg.onupdatefound = () => {
            const worker = reg.installing
            if (worker)
              worker.onstatechange = () => {
                if (worker.state === 'installed' && navigator.serviceWorker.controller) setUpdate(worker)
              }
          }
        })
        .catch(() => setProblem('No se pudo preparar la instalación sin conexión'))
    }
    return () => {
      cancelled = true
      window.removeEventListener('offline', change)
      window.removeEventListener('online', change)
      if (checkUpdate) {
        window.removeEventListener('focus', checkUpdate)
        window.removeEventListener('online', checkUpdate)
      }
    }
  }, [])
  return (
    <>
      {!online && (
        <div role="alert" className="notice">
          Sin conexión · La reproducción necesita red
        </div>
      )}
      {update && (
        <button
          className="notice"
          onClick={() => {
            navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
              once: true,
            })
            update.postMessage('update')
          }}
        >
          Nueva versión · Actualizar y reiniciar
        </button>
      )}
      {!active ? (
        <Access access={() => setActive(true)} />
      ) : data ? (
        <App s={data} refresh={refresh} />
      ) : (
        <main className="boot">
          <Brand />
          {!problem && <i className="spin" />}
        </main>
      )}
      {problem && active && (
        <div className="notice">
          {problem}
          <button onClick={refresh}>Reintentar</button>
          <button onClick={forget}>Salir</button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<Root />)
