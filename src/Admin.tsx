import { useCallback, useEffect, useState } from 'react'
import { api, link } from './client.ts'
import { useWave } from './context.ts'
import { Loading, Modal } from './ui.tsx'
const roles = (
  <>
    <option value="user">Usuario</option>
    <option value="dj">DJ</option>
    <option value="admin">Administrador</option>
  </>
)
const labels: Record<string, string> = {
  invites: 'Permitir invitaciones',
  audius: 'Audius',
  musicbrainz: 'MusicBrainz',
  youtube: 'YouTube',
}
export default function Admin() {
  const { alert, refresh, s } = useWave()
  const [d, set] = useState<any>(),
    [url, show] = useState(''),
    [error, fail] = useState('')
  const load = useCallback(
    () =>
      api('admin')
        .then(set)
        .catch((e) => fail(e.message)),
    [],
  )
  useEffect(() => {
    void load()
  }, [load])
  async function send(op: string, data = {}) {
    try {
      const r = await api('admin/' + op, data)
      if (r.token) show(link((op === 'reset' ? 'reset' : 'register') + '/' + r.token))
      else alert(r.file ? 'Copia creada · ' + r.file : 'Operación completada')
      await load()
      await refresh()
    } catch (e) {
      alert((e as Error).message)
    }
  }
  if (error) return <p role="alert">{error}</p>
  if (!d) return <Loading />
  return (
    <>
      <div className="line">
        <h1>Administración</h1>
        <button className="btn" onClick={load}>
          Actualizar
        </button>
      </div>
      <p>
        {d.auth} · {d.db} · {d.push ? 'Push configurado' : 'Sin push'} · {d.memory} MB de memoria ·{' '}
        {Math.floor(d.uptime / 60)} min de proceso
      </p>
      <div className="blocky">
        <h2>Invitaciones</h2>
        {d.settings.invites && (
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault()
              void send('invite', Object.fromEntries(new FormData(e.currentTarget)))
            }}
          >
            <input
              aria-label="Correo de invitación"
              type="email"
              placeholder="Correo del invitado"
              required
              name="email"
            />
            <select aria-label="Perfil de invitación" name="role">
              {roles}
            </select>
            <button className="btn accent">Crear enlace</button>
          </form>
        )}
        {d.pending.map((i: any) => (
          <div className="line" key={i.email + i.kind}>
            <p>
              {i.email} · {i.kind === 'reset' ? 'Recuperación' : 'Invitación'} hasta{' '}
              {new Date(i.expires).toLocaleString()}
            </p>
            <button className="btn" onClick={() => send('revoke', { email: i.email })}>
              Revocar
            </button>
          </div>
        ))}
      </div>
      <h2>Usuarios · {d.accounts.length}</h2>
      {d.accounts.map((u: any) => (
        <div className="blocky" key={u.id}>
          <b>{u.name}</b>
          <p>
            {u.email} · {u.seen ? 'Actividad el ' + new Date(u.seen).toLocaleString() : 'Sin actividad'}
          </p>
          {u.id !== s.me.id && (
            <div className="actions">
              <select
                aria-label={'Rol de ' + u.name}
                value={u.role}
                onChange={(e) => send('account', { ...u, role: e.target.value })}
              >
                {roles}
              </select>
              <button className="btn" onClick={() => send('account', { ...u, disabled: !u.disabled })}>
                {u.disabled ? 'Reactivar' : 'Suspender'}
              </button>
              <button className="btn" onClick={() => send('reset', { email: u.email })}>
                Enlace de recuperación
              </button>
            </div>
          )}
        </div>
      ))}
      <h2>Servicios y configuración</h2>
      {Object.keys(labels).map((k) => (
        <div key={k} className="line setting">
          <span>{labels[k]}</span>
          {d.configured[k] ? (
            <button className="btn" onClick={() => send('setting', { key: k, value: !d.settings[k] })}>
              {d.settings[k] ? 'Desactivar' : 'Activar'}
            </button>
          ) : (
            <small>Falta configuración</small>
          )}
        </div>
      ))}
      <p>SoundCloud · {d.soundcloud.reason}</p>
      <h3>Peticiones desde el arranque</h3>
      {Object.entries(d.metrics).length === 0 && <p>Aún no hay mediciones.</p>}
      {Object.entries(d.metrics).map(([k, v]: [string, any]) => (
        <p key={k}>
          {k} · {v.calls} consultas · {v.failures} fallos · última respuesta {v.ms} ms ·{' '}
          {v.until > Date.now() ? 'Pausado' : 'Circuito cerrado'}
        </p>
      ))}
      <h3>Radar</h3>
      <p>
        {d.settings.lastRadar
          ? new Date(d.settings.lastRadar.at).toLocaleString() +
            ' · ' +
            d.settings.lastRadar.errors +
            ' errores'
          : 'Sin sincronización registrada'}
      </p>
      <button className="btn" onClick={() => send('radar')}>
        Sincronizar artistas
      </button>
      <h2>Incidencias · {d.incidents.filter((x: any) => !x.resolved).length} abiertas</h2>
      {d.incidents.map((i: any) => (
        <div key={i.id} className="line setting">
          <p>
            {i.kind} · {i.detail} · {new Date(i.created).toLocaleString()}
          </p>
          {i.resolved ? (
            <small>Resuelta</small>
          ) : (
            <button className="btn" onClick={() => send('resolve', { id: i.id })}>
              Resolver
            </button>
          )}
        </div>
      ))}
      <h2>Copias de datos</h2>
      <p>Copias privadas en el servidor. Supabase Auth requiere su propia copia.</p>
      <button className="btn" onClick={() => send('backup')}>
        Crear copia
      </button>
      {d.backups.map((x: any) => (
        <p key={x.file}>
          {x.file} · {x.bytes} bytes
        </p>
      ))}
      {url && (
        <Modal title="Enlace de un solo uso" close={() => show('')}>
          <p>Compártelo en privado solo con la persona indicada. No se volverá a mostrar.</p>
          <input readOnly aria-label="Enlace privado" value={url} onFocus={(e) => e.target.select()} />
          <button
            className="btn accent"
            onClick={() =>
              navigator.clipboard
                .writeText(url)
                .then(() => show(''))
                .catch(() => alert('Selecciona el enlace para copiarlo'))
            }
          >
            Copiar enlace
          </button>
        </Modal>
      )}
    </>
  )
}
