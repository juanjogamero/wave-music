import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { ArrowUp, Heart, ThumbsUp, Trash2, Play } from 'lucide-react'
import { api, go, link } from './client.ts'
import { useWave } from './context.ts'
import { Art, Empty, Icon } from './ui.tsx'
import { affinity } from './discover.ts'
import type { Room } from './model.ts'
function Party({ r }: { r: Room }) {
  const { s, act, all, p, alert } = useWave(),
    [qr, show] = useState('')
  const url = link('join/' + r.id),
    host = r.owner === s.me.id
  const op = (op: string, id?: string) => act('party', { room: r.id, op, id })
  const [term, set] = useState('')
  useEffect(() => {
    QRCode.toDataURL(url, { width: 200, margin: 2 }).then(show)
  }, [url])
  return (
    <section className="blocky">
      <div className="line">
        <h2>{r.name}</h2>
        <button
          className="btn"
          onClick={() => {
            if (!host || confirm('¿Cerrar la fiesta para todos?')) void op(host ? 'close' : 'leave')
          }}
        >
          {host ? 'Cerrar fiesta' : 'Salir'}
        </button>
      </div>
      <p>
        {host ? 'Anfitrión' : 'Participante'} · {r.cap} peticiones por persona ·{' '}
        {r.genres.join(', ') || 'Todos los géneros'}
      </p>
      <details>
        <summary>Invitar por enlace o QR</summary>
        <p>Solo para personas con cuenta en WAVE.</p>
        <img width={175} alt="Código QR de la sala" src={qr || undefined} />
        <input
          aria-label="Enlace de la fiesta"
          value={url}
          readOnly
          onFocus={(e) => e.target.select()}
        />
        <button
          className="btn"
          onClick={() =>
            navigator.clipboard
              .writeText(url)
              .then(() => alert('Enlace copiado'))
              .catch(() => alert('Selecciona el enlace para copiarlo'))
          }
        >
          Copiar enlace
        </button>
      </details>
      <input
        aria-label="Proponer una canción"
        placeholder="Proponer desde la biblioteca o tendencias"
        value={term}
        onChange={(e) => set(e.target.value)}
      />
      {term &&
        all
          .filter((t) => t.free && (t.title + t.artist).toLowerCase().includes(term.toLowerCase()))
          .slice(0, 6)
          .map((t) => (
            <button
              key={t.id}
              className="choice"
              onClick={async () => {
                if (await act('party', { room: r.id, op: 'add', track: t.id })) set('')
              }}
            >
              + {t.title} · {t.artist}
            </button>
          ))}
      <h3>Cola de la fiesta</h3>
      {!r.entries.length && <p>Abre las opciones de cualquier canción para proponerla.</p>}
      {r.entries.map((e) => {
        const t = all.find((t) => t.id === e.track)
        if (!t) return null
        return (
          <div key={e.id} className="line songSm">
            <Art t={t} />
            <b>{t.title}</b>
            <span>{e.votes.length}</span>
            {e.votes.includes(s.me.id) ? (
              <ThumbsUp className="active" />
            ) : (
              <Icon title="Votar" onClick={() => op('vote', e.id)}>
                <ThumbsUp />
              </Icon>
            )}
            {host && (
              <>
                <Icon title="Reproducir aquí" onClick={() => p.start(t)}>
                  <Play />
                </Icon>
                <Icon title="Priorizar" onClick={() => op('pin', e.id)}>
                  <ArrowUp />
                </Icon>
                <Icon title="Descartar" onClick={() => op('remove', e.id)}>
                  <Trash2 />
                </Icon>
                <button onClick={() => op('block', e.id)}>Bloquear</button>
              </>
            )}
          </div>
        )
      })}
    </section>
  )
}
export default function Community({ tab, id }: { tab: string; id?: string }) {
  const { s, act, alert, all, edit, menu } = useWave()
  const [code, setCode] = useState('')
  useEffect(() => {
    if (tab === 'join' && id) void act('join', { id }).then(() => go('party'))
  }, [tab, id])
  return (
    <>
      <h1>
        {tab === 'inbox' ? 'Bandeja musical' : tab === 'community' ? 'WAVE Connect' : 'WAVE Party'}
      </h1>
      <div className="chips">
        <a href="#community" className={tab === 'community' ? 'picked' : ''}>
          Amigos
        </a>
        <a href="#inbox" className={tab === 'inbox' ? 'picked' : ''}>
          Bandeja · {s.inbox.length}
        </a>
        <a href="#party" className={tab === 'party' ? 'picked' : ''}>
          Fiestas
        </a>
      </div>
      {tab === 'community' ? (
        <>
          <div className="line blocky">
            <div>
              <p>Tu código de amistad</p>
              <strong className="code">{s.me.code}</strong>
            </div>
            <button
              className="btn"
              onClick={() =>
                navigator.clipboard
                  .writeText(s.me.code)
                  .then(() => alert('Código copiado'))
                  .catch(() => alert('Selecciona el código para copiarlo'))
              }
            >
              Copiar
            </button>
          </div>
          <form
            className="line"
            onSubmit={async (e) => {
              e.preventDefault()
              if (await act('friend', { code })) {
                alert('Solicitud enviada')
                setCode('')
              }
            }}
          >
            <input
              aria-label="Código de amistad"
              required
              placeholder="Código de un amigo"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="submit" className="btn accent">
              Añadir
            </button>
          </form>
          {s.sent.length > 0 && <p>Solicitudes enviadas · {s.sent.length}</p>}
          {s.invites.map((f) => (
            <div key={f.id} className="line">
              <b>{f.name}</b>
              <button className="btn" onClick={() => act('accept', { id: f.id })}>
                Aceptar
              </button>
              <button onClick={() => act('unfriend', { id: f.id })}>Rechazar</button>
            </div>
          ))}
          <h2>Tu círculo</h2>
          {!s.friends.length && (
            <Empty text="Comparte tu código con alguien que ya tenga cuenta. Tu actividad es privada por defecto." />
          )}
          {s.friends.map((f) => {
            const score = affinity(s, f),
              last = all.find((t) => t.id === f.latest)
            return (
              <section key={f.id} className="blocky">
                <div className="line">
                  <h3>{f.name}</h3>
                  <button
                    className="subtle"
                    onClick={() => {
                      if (confirm('¿Eliminar esta amistad?')) void act('unfriend', { id: f.id })
                    }}
                  >
                    Eliminar
                  </button>
                </div>
                {score !== null ? (
                  <>
                    <h2>{score} % de afinidad</h2>
                    <p>Porcentaje de artistas y géneros en común sobre el total de ambos.</p>
                    <p>{f.genres?.join(' · ')}</p>
                    <button
                      className="btn"
                      onClick={() => edit(undefined, [...new Set([...s.likes, ...(f.ids || [])])])}
                    >
                      Combinar favoritos
                    </button>
                  </>
                ) : (
                  <p>La comparación requiere favoritos y un perfil musical compartido.</p>
                )}
                {last && (
                  <button className="choice" onClick={() => menu(last)}>
                    Última escucha · {last.title}
                  </button>
                )}
              </section>
            )
          })}
          <h2>Grupos privados</h2>
          <p>
            Envía una recomendación a varias personas a la vez. Solo tú puedes ver los integrantes del
            grupo.
          </p>
          {s.circles.map((g) => (
            <div key={g.id} className="line setting">
              <b>
                {g.name} · {g.members.length}
              </b>
              <button className="btn" onClick={() => act('remove-circle', { id: g.id })}>
                Eliminar grupo
              </button>
            </div>
          ))}
          {!!s.friends.length && (
            <details>
              <summary>Crear grupo</summary>
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const form = e.currentTarget,
                    d = new FormData(form)
                  const members = d.getAll('member')
                  if (!members.length) return alert('Selecciona al menos un amigo')
                  if (await act('circle', { members, name: d.get('name') })) form.reset()
                }}
              >
                <input
                  required
                  name="name"
                  aria-label="Nombre del grupo"
                  placeholder="Nombre del grupo"
                  maxLength={70}
                />
                {s.friends.map((f) => (
                  <label key={f.id} className="check">
                    <input type="checkbox" name="member" value={f.id} />
                    {f.name}
                  </label>
                ))}
                <button className="btn accent">Guardar grupo</button>
              </form>
            </details>
          )}
          <a className="subtle" href="#settings">
            Configurar mi privacidad →
          </a>
        </>
      ) : tab === 'inbox' ? (
        <>
          {!s.inbox.length && <Empty text="Aquí recibirás las canciones que te envíen tus amigos." />}
          {s.inbox.map((m) => {
            const t = all.find((t) => t.id === m.track)
            return (
              t && (
                <div className="line songSm" key={m.id}>
                  <Art t={t} />
                  <button onClick={() => menu(t)}>
                    {t.title}
                    <small>
                      {s.friends.find((f) => f.id === m.sender)?.name || 'Contacto'} · {m.note}
                    </small>
                  </button>
                  <Icon title="Reaccionar" on={m.heart} onClick={() => act('heart', { id: m.id })}>
                    <Heart fill={m.heart ? 'currentColor' : 'none'} />
                  </Icon>
                </div>
              )
            )
          })}
          <h2>Enviadas</h2>
          {s.outbox.map((m) => (
            <p key={m.id}>
              {all.find((t) => t.id === m.track)?.title} ·{' '}
              {s.friends.find((f) => f.id === m.receiver)?.name || 'Contacto'} {m.heart ? '♥' : ''}
            </p>
          ))}
        </>
      ) : (
        <>
          <details open={!s.rooms.length}>
            <summary>Crear una fiesta</summary>
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault()
                const form = e.currentTarget,
                  d = new FormData(form)
                if (
                  await act('room', {
                    name: d.get('name'),
                    cap: Number(d.get('cap')),
                    genres: String(d.get('genres'))
                      .split(',')
                      .map((g) => g.trim())
                      .filter(Boolean),
                  })
                )
                  form.reset()
              }}
            >
              <label>
                Nombre
                <input name="name" required maxLength={70} />
              </label>
              <div className="formgrid">
                <label>
                  Géneros permitidos
                  <input name="genres" placeholder="House, Techno…" />
                </label>
                <label>
                  Máximo de peticiones
                  <input type="number" min="1" max="50" defaultValue="3" name="cap" />
                </label>
              </div>
              <button className="btn accent" type="submit">
                Abrir sala
              </button>
            </form>
          </details>
          {s.rooms.map((r) => (
            <Party key={r.id} r={r} />
          ))}
        </>
      )}
    </>
  )
}
