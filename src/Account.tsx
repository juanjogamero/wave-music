import { Options } from './Options.tsx'
import { updateDevice, standard, useDevice } from './device.ts'
import { personal } from './client.ts'
import { useEffect, useState } from 'react'
import { api, forget, go, saveFile, unique } from './client.ts'
import { useWave } from './context.ts'
import { Empty, Loading } from './ui.tsx'
import { Rows } from './Music.tsx'
import { modules } from './model.ts'
function AudioSettings() {
  const d = useDevice()
  return <section className="stack">
    <h2>Audio y consumo de datos</h2>
    <label className="check"><input type="checkbox" checked={d.dataSaver} onChange={e=>updateDevice({...d,dataSaver:e.target.checked})}/> Ahorro de datos</label>
    <p className="subtle">Usa portadas pequeñas cuando estén disponibles y evita iniciar recomendaciones automáticamente al terminar la cola. No cambia la tasa de bits del audio.</p>
    <label>Calidad de audio
      <select aria-label="Calidad de audio" value="source" disabled>
        <option value="source">Calidad de origen (disponible)</option>
        <option disabled value="96">Baja · 96 kbps</option>
        <option disabled value="160">Normal · 160 kbps</option>
        <option disabled value="320">Alta · 320 kbps</option>
      </select>
    </label>
    <p className="subtle">La fuente actual no ofrece una selección de tasa de bits verificada. Las otras calidades se habilitarán cuando exista un proveedor compatible.</p>
  </section>
}
function Stats() {
  const { s } = useWave()
  const [previous, compare] = useState(0),
    [days, range] = useState(30),
    [rows, set] = useState<any[]>([]),
    [busy, wait] = useState(true),
    [error, fail] = useState('')
  useEffect(() => {
    let on = true
    wait(true)
    Promise.all([
      api('stats?days=' + days),
      days ? api('stats?days=' + days + '&offset=' + days) : Promise.resolve([]),
    ])
      .then(([x, last]) => {
        if (on) {
          fail('')
          set(x)
          compare(last.reduce((n: number, v: any) => n + v.seconds, 0))
        }
      })
      .catch((e) => fail(e.message))
      .finally(() => {
        if (on) wait(false)
      })
    return () => {
      on = false
    }
  }, [days, s.plays[0]?.seconds])
  function groups(k: string) {
    const m = new Map<string, number>()
    rows.forEach((x) => m.set(x[k] || 'Otros', (m.get(x[k]) || 0) + x.seconds))
    return [...m].sort((a, b) => b[1] - a[1])
  }
  const total = rows.reduce((n, x) => n + x.seconds, 0)
  const artists = groups('artist'),
    genres = groups('genre'),
    tracks = groups('track')
  return (
    <>
      <h1>Tus estadísticas</h1>
      <div className="chips">
        {[1, 7, 30, 365, 0].map((n, i) => (
          <button className={n === days ? 'picked' : ''} key={n} onClick={() => range(n)}>
            {['24 horas', '7 días', '30 días', 'Un año', 'Siempre'][i]}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : busy ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text="Cuando escuches música fuera del modo privado, verás aquí tu actividad." />
      ) : (
        <>
          <div className="numbers">
            {[
              [Math.round(total / 6) / 10, 'Minutos'],
              [tracks.length, 'Canciones'],
              [artists.length, 'Artistas'],
              [genres.length, 'Géneros'],
            ].map(([n, k]) => (
              <div key={k}>
                <strong>{n}</strong>
                <small>{k}</small>
              </div>
            ))}
          </div>
          {days > 0 && (
            <p>
              Periodo anterior · {Math.round(previous / 6) / 10} min · cambio de{' '}
              {total > previous ? '+' : ''}
              {Math.round((total - previous) / 6) / 10} min
            </p>
          )}
          {['artist', 'genre', 'day'].map((k, i) => {
            const a = groups(k),
              max = a[0][1]
            if (k === 'day') a.sort((x, y) => String(y[0]).localeCompare(String(x[0])))
            return (
              <section key={k} className="blocky">
                <h2>{['Artistas más escuchados', 'Géneros', 'Tiempo por día'][i]}</h2>
                {a.slice(0, 12).map(([v, n]) => (
                  <div className="chart" key={v}>
                    <span>{k === 'day' ? new Date(v).toLocaleDateString('es') : v}</span>
                    <div>
                      <i style={{ width: (100 * n) / max + '%' }} />
                    </div>
                    <small>{Math.round(n / 6) / 10} min</small>
                  </div>
                ))}
              </section>
            )
          })}
          <details>
            <summary>Retos del periodo</summary>
            {[
              [artists.length, 10, 'artistas diferentes'],
              [genres.length, 5, 'géneros'],
              [tracks.length, 25, 'canciones distintas'],
            ].map(([a, b, k]) => (
              <p key={k}>
                {+a >= +b ? '✓ ' : ''}
                {a} de {b} {k}
              </p>
            ))}
          </details>
        </>
      )}
      <a className="btn" href="#memories">
        WAVE Time Machine →
      </a>
    </>
  )
}
function Memories() {
  const { s, all, edit } = useWave()
  const [from, a] = useState(''),
    [to, b] = useState(''),
    [mode, choose] = useState(''),
    [summer, set] = useState(false)
  const xs = unique(
    s.plays
      .filter(
        (p) =>
          (!from || p.played >= from) &&
          (!to || p.played.slice(0, 10) <= to) &&
          (!mode || p.mode === mode) &&
          (!summer || [5, 6, 7].includes(new Date(p.played).getMonth())),
      )
      .map((p) => all.find((t) => t.id === p.track)!)
      .filter(Boolean),
  )
  return (
    <>
      <h1>WAVE Time Machine</h1>
      <p>Recupera un viaje, un verano o un cumpleaños entre tus últimas 1.500 escuchas.</p>
      <div className="formgrid">
        <label>
          Desde
          <input type="date" onChange={(e) => a(e.target.value)} />
        </label>
        <label>
          Hasta
          <input type="date" onChange={(e) => b(e.target.value)} />
        </label>
        <label>
          Modo
          <select onChange={(e) => choose(e.target.value)}>
            <option value="">Cualquiera</option>
            {Object.keys(s.prefs.modes).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" onChange={(e) => set(e.target.checked)} />
          Solo veranos
        </label>
      </div>
      {xs.length > 0 && (
        <button
          className="btn accent"
          onClick={() =>
            edit(
              undefined,
              xs.map((t) => t.id),
            )
          }
        >
          Crear playlist de recuerdos
        </button>
      )}
      <Rows tracks={xs} />
    </>
  )
}
function Devices() {
  const { s, alert } = useWave(),
    [sessions, set] = useState<any[]>([]),
    [sub, store] = useState<PushSubscription | null>(null)
  useEffect(() => {
    void api('sessions')
      .then(set)
      .catch((e) => alert(e.message))
    if ('serviceWorker' in navigator && 'PushManager' in window)
      void navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then(store)
  }, [])
  async function toggle() {
    try {
      if (sub) {
        await api('push', { subscription: null })
        await sub.unsubscribe()
        store(null)
        return
      }
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return alert('Permiso de notificaciones no concedido')
      const reg = await navigator.serviceWorker.ready
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: s.available.push!,
      })
      await api('push', { subscription })
      store(subscription)
    } catch (e) {
      alert((e as Error).message)
    }
  }
  return (
    <>
      <h2>Instalar WAVE</h2>
      <p>
        En iPhone, abre Safari, pulsa Compartir y elige Añadir a pantalla de inicio. Activa Abrir como
        app si aparece.
      </p>
      <p>
        En Android, abre el menú de Chrome y pulsa Instalar aplicación o Añadir a pantalla de inicio.
      </p>
      {s.available.push &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      import.meta.env.PROD ? (
        <button className="btn" onClick={toggle}>
          {sub ? 'Desactivar avisos en la cuenta' : 'Activar avisos del radar'}
        </button>
      ) : (
        <p>
          Los avisos requieren claves VAPID y un navegador compatible. En iPhone, usa la aplicación
          instalada.
        </p>
      )}
      <h2>Sesiones</h2>
      {sessions.map((x, i) => (
        <p key={i}>
          {x.current ? 'Este dispositivo' : 'Otro dispositivo'} · {new Date(x.created).toLocaleString()}{' '}
          · {x.device.slice(0, 56)}
        </p>
      ))}
      <div className="actions">
        <button
          className="btn"
          onClick={async () => {
            try {
              await api('logout', {})
            } finally {
              forget()
            }
          }}
        >
          Cerrar sesión
        </button>
        <button
          className="btn"
          onClick={() =>
            api('logout', { all: true })
              .then(forget)
              .catch((e) => alert(e.message))
          }
        >
          Cerrar todas
        </button>
      </div>
    </>
  )
}
export default function Account({ tab }: { tab: string }) {
  const { s, settings, act, alert } = useWave(),
    c = s.prefs
  const [mode, setMode] = useState(c.mode)
  if (tab === 'stats') return <Stats />
  if (tab === 'memories') return <Memories />
  const cfg = c.modes[mode] || c.modes[c.mode]
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget),
      n = String(d.get('newmode') || mode).trim() || mode
    const order = d
      .getAll('modules')
      .map(String)
      .sort((a, b) => Number(d.get('sort' + a)) - Number(d.get('sort' + b)))
    if (!order.length) return alert('Selecciona al menos un módulo')
    const ok = await settings(
      {
        mode: n,
        modes: {
          ...c.modes,
          [n]: {
            genre: String(d.get('genre')),
            min: Number(d.get('min')),
            volume: Number(d.get('volume')),
          },
        },
        private: d.has('private'),
        share: d.has('share'),
        clean: d.has('clean'),
        studio: s.me.role === 'dj' && d.has('studio'),
        theme: String(d.get('theme')),
        accent: String(d.get('accent')),
        density: String(d.get('density')),
        size: String(d.get('size')),
        modules: order,
        discovery: +String(d.get('discovery')),
        interests: String(d.get('interests'))
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
      },
      String(d.get('name')),
    )
    if (ok) {
      setMode(n)
      alert('Preferencias guardadas')
    }
  }
  return (
    <div className="settings">
      <h1>Configuración</h1>
      <p>
        {personal ? 'Solo en este navegador' : s.me.email} ·{' '}
        {s.me.role === 'admin' ? 'Administrador' : s.me.role === 'dj' ? 'DJ' : 'Usuario'}
      </p>
      <div className="chips">
        <a href="#stats">Estadísticas</a>
        <a href="#memories">Time Machine</a>
        {s.me.role === 'admin' && <a href="#admin">Administración</a>}
        {s.me.role === 'dj' && c.studio && <a href="#studio">Studio</a>}
      </div>
      <AudioSettings />
      <Options />
      <form onSubmit={save} key={s.rev} className="stack">
        <h2>Perfil musical</h2>
        <div className="formgrid">
          <label>
            Nombre
            <input name="name" required maxLength={70} defaultValue={s.me.name} />
          </label>
          <label>
            Géneros favoritos
            <input name="interests" defaultValue={c.interests.join(', ')} placeholder="House, Pop…" />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" name="private" defaultChecked={c.private} /> Sesión privada, sin guardar
          escuchas
        </label>
        {!personal && (
          <label className="check">
            <input type="checkbox" name="share" defaultChecked={c.share} /> Compartir favoritos y última
            escucha con amigos
          </label>
        )}
        <label className="check">
          <input type="checkbox" name="clean" defaultChecked={c.clean} /> Solo recomendar pistas marcadas
          como limpias
        </label>
        {s.me.role === 'dj' && (
          <label className="check">
            <input type="checkbox" name="studio" defaultChecked={c.studio} /> Activar WAVE Studio
          </label>
        )}
        <h2>Aspecto</h2>
        <div className="formgrid">
          {(
            [
              ['theme', 'Tema', ['Oscuro', 'OLED', 'Claro']],
              ['density', 'Densidad', ['Normal', 'Compacta', 'Amplia']],
              ['size', 'Portadas', ['Normal', 'Pequeña', 'Grande']],
            ] as const
          ).map(([k, label, options]) => (
            <label key={k}>
              {label}
              <select name={k} defaultValue={c[k]}>
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Acento
            <input name="accent" type="color" defaultValue={c.accent} />
          </label>
        </div>
        <details>
          <summary>Secciones y orden del inicio</summary>
          {[...new Set([...c.modules, ...modules])].map((x, i) => (
            <div className="line setting" key={x}>
              <label className="check">
                <input name="modules" defaultChecked={c.modules.includes(x)} type="checkbox" value={x} />
                {x}
              </label>
              <input
                aria-label={'Posición ' + x}
                type="number"
                name={'sort' + x}
                min="1"
                max="5"
                defaultValue={i + 1}
              />
            </div>
          ))}
        </details>
        <h2>Modo de escucha</h2>
        <div className="formgrid">
          <label>
            Modo activo
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              {Object.keys(c.modes).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Crear modo a partir de este
            <input name="newmode" placeholder="Nombre opcional" maxLength={45} />
          </label>
        </div>
        <div key={mode} className="formgrid">
          <label>
            Género preferente
            <input name="genre" defaultValue={cfg.genre} />
          </label>
          <label>
            BPM mínimos
            <input name="min" type="number" min="0" max="350" defaultValue={cfg.min} />
          </label>
          <label>
            Volumen
            <input name="volume" type="range" min="0" max="1" step=".05" defaultValue={cfg.volume} />
          </label>
          <label>
            Familiar → Nuevo
            <input name="discovery" type="range" min="0" max="100" defaultValue={c.discovery} />
          </label>
        </div>
        <button className="btn accent" type="submit">
          Guardar preferencias
        </button>
      </form>
      {!personal && <Devices />}
      <h2>Tus datos</h2>
      <div className="actions">
        <button
          className="btn"
          onClick={() =>
            api('export')
              .then((data) =>
                saveFile(
                  {
                    ...data,
                    studioLocal: JSON.parse(localStorage.getItem('wave.dj.' + s.me.id) || '[]'),
                  },
                  'wave-datos.json',
                ),
              )
              .catch((e) => alert(e.message))
          }
        >
          Exportar JSON
        </button>
        <button
          className="danger"
          onClick={async () => {
            const email = personal
              ? confirm('¿Borrar la biblioteca y los ajustes de este navegador?')
                ? 'local'
                : ''
              : prompt(
                  'Eliminar tu cuenta y bibliotecas de forma permanente. Escribe tu correo para confirmar.',
                )
            if (email && (await act('erase', { email }))) {
              updateDevice(standard)
              localStorage.removeItem('wave.queries')
              localStorage.removeItem('wave.volume')
              localStorage.removeItem('wave.dj.' + s.me.id)
              forget()
            }
          }}
        >
          {personal ? 'Borrar datos locales' : 'Eliminar cuenta'}
        </button>
      </div>
    </div>
  )
}
