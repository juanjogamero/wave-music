import { useEffect, useState } from 'react'
import { ExternalLink, Disc3 } from 'lucide-react'
import { api } from './client.ts'
import { Loading, Empty, Art } from './ui.tsx'
import { useWave } from './context.ts'
import { useDevice, recentQueries } from './device.ts'
import type { Track } from './model.ts'
export const mixes = [
  'Latin',
  'House',
  'Pop',
  'Techno',
  'Electronic',
  'Hip-Hop/Rap',
  'Rock',
  'Drum & Bass',
  'Ambient',
  'Dubstep',
]
export const mixName = (g: string) =>
  ({ Latin: 'Latino', Electronic: 'Electrónica', 'Hip-Hop/Rap': 'Hip hop' })[g] || g
export function Quick({ recent }: { recent: Track[] }) {
  const { s, p, all } = useWave()
  const hits = recent.slice(0, 8)
  return hits.length || s.lists.length || s.likes.length ? (
    <div className="quick">
      {!!s.likes.length && (
        <a href="#likes">
          <span>♥</span>Me gusta
        </a>
      )}
      {s.lists.slice(0, 3).map((l) => (
        <a href={'#list/' + l.id} key={l.id}>
          <Art t={all.find((t) => t.id === l.ids[0])} />
          <b>{l.name}</b>
        </a>
      ))}
      {hits.slice(0, 8 - Math.min(s.lists.length, 3) - Number(!!s.likes.length)).map((t) => (
        <button key={t.id} onClick={() => p.start(t, hits)}>
          <Art t={t} />
          <b>{t.title}</b>
        </button>
      ))}
    </div>
  ) : null
}
export function SearchHistory() {
  const d = useDevice(),
    { s, search } = useWave(),
    [items, set] = useState(recentQueries)
  if (!d.recentSearch || s.prefs.private || !items.length) return null
  return (
    <>
      <div className="line">
        <h2>Búsquedas recientes</h2>
        <button
          className="subtle"
          onClick={() => {
            localStorage.removeItem('wave.queries')
            set([])
          }}
        >
          Borrar todo
        </button>
      </div>
      <div className="chips">
        {items.map((q) => (
          <button key={q} onClick={() => search(q)}>
            {q}
          </button>
        ))}
      </div>
    </>
  )
}
export function Outside({
  q,
  apple = false,
  onFind,
}: {
  q: string
  apple?: boolean
  onFind?: (q: string) => void
}) {
  const [page, set] = useState(0),
    [rows, show] = useState<any[]>([]),
    [busy, wait] = useState(true),
    [error, fail] = useState('')
  useEffect(() => {
    let on = true
    wait(true)
    fail('')
    const id = setTimeout(
      () =>
        api((apple ? 'commercial' : 'releases') + '?' + new URLSearchParams({ q, page: String(page) }))
          .then((x) => {
            if (on) show(x)
          })
          .catch(() => {
            if (on) fail('Fuente sin respuesta. Prueba otra búsqueda o vuelve más tarde.')
          })
          .finally(() => {
            if (on) wait(false)
          }),
      apple ? 850 : 500,
    )
    return () => {
      on = false
      clearTimeout(id)
    }
  }, [q, page, apple])

  return (
    <section className="outside">
      <h2>{apple ? 'Catálogo comercial' : 'Música abierta'}</h2>
      <p>
        {apple
          ? 'Resultados de iTunes España. Los enlaces abren Apple Music fuera de WAVE. La escucha completa puede requerir suscripción.'
          : 'Lanzamientos de Netlabels en Internet Archive · CC BY 4.0. Abre un álbum para comprobar las pistas disponibles.'}
      </p>
      {busy ? (
        <Loading />
      ) : error ? (
        <Empty text={error} />
      ) : !rows.length ? (
        <Empty text="No hay resultados para esta búsqueda." />
      ) : (
        rows.map((x) =>
          apple ? (
            <div className="recordLink" key={x.id}>
              <span>
                <b>{x.title}</b>
                <small>
                  {x.artist} · {x.album}
                </small>
              </span>
              <button className="subtle" onClick={() => onFind?.(x.artist + ' ' + x.title)}>
                Buscar en Audius
              </button>
              <a
                href={
                  'https://music.youtube.com/search?q=' + encodeURIComponent(x.artist + ' ' + x.title)
                }
                target="_blank"
                rel="noreferrer"
              >
                YouTube Music <ExternalLink size={15} />
              </a>
              <a href={x.url} target="_blank" rel="noreferrer">
                Apple Music <ExternalLink size={15} />
              </a>
            </div>
          ) : (
            <a className="recordLink" key={x.id} href={'#archive/' + x.id}>
              <Disc3 />
              <span>
                <b>{x.title}</b>
                <small>{x.artist}</small>
              </span>
            </a>
          ),
        )
      )}
      {!busy && (
        <div className="actions">
          {page > 0 && (
            <button className="btn" onClick={() => set(page - 1)}>
              Anterior
            </button>
          )}
          {!error && rows.length >= (apple ? 20 : 18) && (
            <button className="btn" onClick={() => set(page + 1)}>
              Siguiente
            </button>
          )}
        </div>
      )}
    </section>
  )
}
