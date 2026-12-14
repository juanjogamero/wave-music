import { personal } from './client.ts'
import { useEffect, useState } from 'react'
import {
  Play,
  Pause,
  Plus,
  Heart,
  Ellipsis,
  Clock3,
  ArrowLeft,
  ArrowRight,
  ListPlus,
  Users,
  Search,
  SlidersHorizontal,
  MoreHorizontal,
  Music2,
  Check,
  ArrowUp,
  ArrowDown,
  Trash2,
  ExternalLink,
} from 'lucide-react'
import { useWave } from './context.ts'
import type { Track, List, Rule } from './model.ts'
import { Art, Icon, Modal, Loading, Empty } from './ui.tsx'
import { api, time, go, genres, unique } from './client.ts'
import { ready, filter, recommend, parse } from './discover.ts'
import { norm } from './identity.ts'
function PlayBtn({ t, xs, big = false }: { t: Track; xs: Track[]; big?: boolean }) {
  const { p } = useWave()
  if (!ready(t))
    return <span className="badge">{t.status === 'unavailable' ? 'No disponible' : 'Solo ficha'}</span>
  const current = p.current?.id === t.id,
    paused = current && p.playing
  return (
    <button
      aria-label={(paused ? 'Pausar ' : 'Reproducir ') + t.title}
      className={big ? 'btn accent' : 'roundPlay'}
      onClick={() => (current ? p.toggle() : p.start(t, xs))}
    >
      {paused ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      {big && (paused ? 'Pausar' : 'Reproducir')}
    </button>
  )
}
export function Rows({
  tracks,
  small = false,
  list,
}: {
  tracks: Track[]
  small?: boolean
  list?: List
}) {
  const { s, p, menu, like, artist, act, edit, settings } = useWave()
  const [selected, select] = useState<string[]>([]),
    [multi, setMulti] = useState(false),
    [limit, more] = useState(40)
  const editable = list && (list.owner === s.me.id || list.editor === s.me.id) && !list.rule
  const change = (i: number, offset: number) => {
    if (!list) return
    const ids = [...list.ids],
      n = ids.indexOf(tracks[i].id)
    if (n < 0) return
    const [item] = ids.splice(n, 1)
    if (offset) ids.splice(n + offset, 0, item)
    void act('list', { ...list, ids })
  }
  if (!tracks.length) return <Empty text="No hay canciones en esta selección." />
  return (
    <div className={'rows ' + (small ? 'miniRows' : '')}>
      {!small && (
        <div className="row tableHead">
          <button
            title="Selección múltiple"
            onClick={() => {
              setMulti(!multi)
              select([])
            }}
          >
            <span aria-hidden>{multi ? '×' : '#'}</span>
            <span className="sr-only">Selección múltiple</span>
          </button>
          <span>Título</span>
          <span className="genre">Género</span>
          <button
            className="multi"
            onClick={() => {
              setMulti(!multi)
              select([])
            }}
          >
            {multi ? 'Cancelar' : 'Seleccionar'}
          </button>
          <Clock3 size={15} />
          <span />
        </div>
      )}
      {multi && selected.length > 0 && (
        <div className="flex flex-wrap gap-2 my-3">
          <button className="btn" onClick={() => edit(undefined, selected)}>
            Playlist con {selected.length} pistas
          </button>
          <button
            className="btn"
            onClick={() => {
              const tag = prompt('Etiqueta común')
              if (tag)
                void settings({
                  tags: { ...s.prefs.tags, ...Object.fromEntries(selected.map((k) => [k, tag])) },
                })
            }}
          >
            Etiquetar
          </button>
        </div>
      )}
      {tracks.slice(0, limit).map((t, i) => {
        const liked = s.likes.includes(t.id),
          active = p.current?.id === t.id
        return (
          <div className={'row ' + (active ? 'current' : '')} key={t.id + i}>
            {multi ? (
              <input
                type="checkbox"
                aria-label={'Seleccionar ' + t.title}
                checked={selected.includes(t.id)}
                onChange={() =>
                  select(
                    selected.includes(t.id) ? selected.filter((v) => v !== t.id) : [...selected, t.id],
                  )
                }
              />
            ) : (
              <button
                aria-label={
                  (active && p.playing ? 'Ⅱ Pausar ' : String(i + 1) + ' Reproducir ') + t.title
                }
                className="rowIndex"
                onClick={() => (ready(t) ? (active ? p.toggle() : p.start(t, tracks)) : menu(t))}
              >
                <span>{active && p.playing ? 'Ⅱ' : i + 1}</span>
                {active && p.playing ? <Pause /> : <Play />}
              </button>
            )}
            <div className="rowTitle">
              <button
                className="coverBtn"
                onClick={() => (ready(t) ? (active ? p.toggle() : p.start(t, tracks)) : menu(t))}
              >
                <Art t={t} />
                <span className="sr-only">Abrir {t.title}</span>
              </button>
              <span>
                <button onClick={() => menu(t)}>{t.title}</button>
                <button className="artist" onClick={() => artist(t)}>
                  {t.artist}
                  {!ready(t) && (t.status === 'unavailable' ? ' · No disponible' : ' · Solo ficha')}
                </button>
              </span>
            </div>
            <span className="genre">{t.genre || t.album || t.source}</span>
            {editable ? (
              <div className="moves">
                {i > 0 && (
                  <Icon title="Subir canción" onClick={() => change(i, -1)}>
                    <ArrowUp />
                  </Icon>
                )}
                {i < tracks.length - 1 && (
                  <Icon title="Bajar canción" onClick={() => change(i, 1)}>
                    <ArrowDown />
                  </Icon>
                )}
                <Icon title="Quitar de la lista" onClick={() => change(i, 0)}>
                  <Trash2 />
                </Icon>
              </div>
            ) : (
              <Icon title={liked ? 'Quitar de Me gusta' : 'Me gusta'} on={liked} onClick={() => like(t)}>
                <Heart fill={liked ? 'currentColor' : 'none'} />
              </Icon>
            )}
            <span className="duration">{t.seconds ? time(t.seconds) : '—'}</span>
            <Icon title={'Opciones de ' + t.title} onClick={() => menu(t)}>
              <Ellipsis />
            </Icon>
          </div>
        )
      })}
      {limit < tracks.length && (
        <button className="btn" onClick={() => more(limit + 40)}>
          Mostrar más
        </button>
      )}
    </div>
  )
}
function Rail({ title, xs }: { title: string; xs: Track[] }) {
  const { menu, artist } = useWave(),
    [node, setNode] = useState<HTMLDivElement | null>(null)
  if (!xs.length) return null
  return (
    <section className="railWrap">
      <div className="line">
        <h2>{title}</h2>
        {xs.length > 4 && (
          <div className="arrows">
            {[-1, 1].map((n) => (
              <Icon
                key={n}
                title={n === 1 ? 'Ver más ' + title : 'Volver en ' + title}
                onClick={() => node?.scrollBy({ left: n * node.clientWidth * 0.86, behavior: 'smooth' })}
              >
                {n === 1 ? <ArrowRight /> : <ArrowLeft />}
              </Icon>
            ))}
          </div>
        )}
      </div>
      <div className="rail" ref={setNode}>
        {xs.slice(0, 24).map((t) => (
          <article key={t.id} className="card">
            <div className="artBox">
              <button aria-label={'Detalles de ' + t.title} onClick={() => menu(t)}>
                <Art t={t} />
              </button>
              <PlayBtn t={t} xs={xs} />
            </div>
            <button className="one" onClick={() => menu(t)}>
              {t.title}
            </button>
            <button className="artist" onClick={() => artist(t)}>
              {t.artist}
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}
export function Home() {
  const { hot, radar, s, all, loading, problem, retry, search, like, menu, artist, settings } = useWave()
  const [spot, setSpot] = useState(0),
    [interests, choose] = useState<string[]>([])
  const pool = hot
    .filter(ready)
    .filter(
      (t) =>
        t.cover &&
        t.artist &&
        t.title.length < 55 &&
        (!s.prefs.clean || t.explicit === false) &&
        !s.prefs.blocks.includes(t.id) &&
        !s.prefs.blocks.includes(t.artist),
    )
  const hero = pool[spot % Math.min(pool.length, 5)]
  const rec = recommend(all, s),
    recent = unique(
      s.plays
        .filter((x) => x.mode === s.prefs.mode)
        .map((x) => all.find((t) => t.id === x.track)!)
        .filter(Boolean),
    )
  const sections: Record<string, React.ReactNode> = {
    Destacados: hero && (
      <section className="hero">
        <Art t={hero} className="heroBG" priority />
        <div className="heroBody">
          <div className="eyebrow">
            <span className="dot" /> DESTACADO DE AUDIUS
          </div>
          <h1>{hero.title}</h1>
          <button className="heroArtist" onClick={() => artist(hero)}>
            {hero.artist}
          </button>
          <div className="heroActions">
            <PlayBtn big t={hero} xs={pool} />
            <Icon title="Guardar en Me gusta" on={s.likes.includes(hero.id)} onClick={() => like(hero)}>
              <Heart fill={s.likes.includes(hero.id) ? 'currentColor' : 'none'} />
            </Icon>
            <Icon title="Más opciones" onClick={() => menu(hero)}>
              <Ellipsis />
            </Icon>
          </div>
        </div>
        <Art t={hero} className="heroCover" priority />
        {pool.length > 1 && (
          <div className="dots">
            {pool.slice(0, 5).map((t, i) => (
              <button
                aria-label={'Destacado ' + (i + 1)}
                key={t.id}
                aria-pressed={t.id === hero.id}
                onClick={() => setSpot(i)}
              />
            ))}
          </div>
        )}
      </section>
    ),
    Tendencias: <Rail title="Tendencias" xs={hot.filter((t) => t.id !== hero?.id)} />,
    'Para ti':
      rec.length &&
      (s.plays.length || s.prefs.interests.length || s.follows.length || s.prefs.mode !== 'Personal') ? (
        <Rail title={'Para ti · ' + s.prefs.mode} xs={rec} />
      ) : null,
    Recientes: <Rail title="Volver a escuchar" xs={recent} />,
    Radar: <Rail title="Radar de lanzamientos" xs={radar} />,
  }
  return (
    <>
      <div className="chips">
        <button className="picked" onClick={() => go('home')}>
          Todo
        </button>
        {['Pop', 'Reggaetón', 'House', 'Techno', 'Breakbeat', 'Afro House', 'Flamenco'].map((k) => (
          <button key={k} onClick={() => search(k)}>
            {k}
          </button>
        ))}
      </div>
      {loading && <Loading />}
      {problem && (
        <Empty text={problem}>
          <button className="btn" onClick={retry}>
            Reintentar
          </button>
        </Empty>
      )}
      {s.prefs.modules.map((k) => (
        <div key={k}>
          {sections[k]}
          {k === 'Tendencias' && s.rev === 0 && s.likes.length === 0 && !loading && (
            <details>
              <summary>Personaliza tu inicio</summary>
              <p>
                Elige estilos para tus recomendaciones. Para seguir a un artista, abre el menú de una
                canción.
              </p>
              <div className="chips">
                {genres.map((g) => (
                  <button
                    key={g}
                    className={interests.includes(g) ? 'picked' : ''}
                    onClick={() =>
                      choose(
                        interests.includes(g) ? interests.filter((x) => x !== g) : [...interests, g],
                      )
                    }
                  >
                    {g}
                  </button>
                ))}
              </div>
              <button className="btn accent" onClick={() => settings({ interests })}>
                Guardar gustos
              </button>
            </details>
          )}
        </div>
      ))}
      {!!hot.length && (
        <section className="mt-7">
          <div className="line">
            <h2>Descubre más</h2>
            <a href="#explore" className="subtle">
              Explorar →
            </a>
          </div>
          <Rows tracks={hot.slice(6, 14)} />
        </section>
      )}
    </>
  )
}
export function SearchPage({ explore }: { explore: boolean }) {
  const { s, query, search, hot, all, artist, edit, loading, retry, problem } = useWave()
  const [groups, group] = useState<any[]>([]),
    [profiles, profile] = useState<any[]>([])
  const [source, setSource] = useState('Audius'),
    [kind, setKind] = useState('Todo'),
    [data, set] = useState<Track[]>([]),
    [videos, video] = useState<any[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [page, turn] = useState(0),
    [rules, tune] = useState(false),
    [custom, apply] = useState<Rule>({})
  const q = explore ? '' : query.trim(),
    r = parse(q),
    natural = !!(r.from || r.min || r.max || (r.remix && q.length > 9)),
    term = natural ? r.genre || (r.remix ? 'Remix' : 'Workout') : q
  useEffect(() => {
    turn(0)
    set([])
    video([])
    profile([])
    group([])
    fail('')
  }, [q, source])
  useEffect(() => {
    if (!term || source === 'Biblioteca') {
      wait(false)
      return
    }
    let on = true
    wait(true)
    const id = setTimeout(() => {
      api('catalog?' + new URLSearchParams({ q: term, offset: String(24 * page), source, full: '1' }))
        .then((x) => {
          if (on) {
            set(x.tracks)
            video(x.videos || [])
            profile(x.artists || [])
            group(x.sets || [])
            fail('')
          }
        })
        .catch((e) => {
          if (on) fail(e.message)
        })
        .finally(() => {
          if (on) wait(false)
        })
    }, 420)
    return () => {
      on = false
      clearTimeout(id)
    }
  }, [term, page, source, q])
  const local = s.tracks.filter(
    (t) =>
      natural ||
      norm([t.title, t.artist, t.album, t.genre, s.prefs.tags[t.id]].join(' ')).includes(norm(q)),
  )
  const base = !q ? hot : source === 'Biblioteca' ? local : data
  const tracks = filter(base, { ...(natural ? r : {}), ...custom }, s)
  const matches = s.lists.filter((l) => norm(l.name).includes(norm(q)))
  const artists = [...new Map(tracks.map((t) => [t.artistId, t])).values()].filter((t) => t.artistId)
  const albums = [...new Map(tracks.filter((t) => t.album).map((t) => [t.album, t])).values()]
  return (
    <>
      <h1>{explore ? 'Explorar' : 'Buscar'}</h1>
      <label className="mobileSearch">
        <Search />
        <input
          autoFocus={!explore}
          type="search"
          aria-label="Buscar en WAVE"
          placeholder="Canciones, artistas, álbumes…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {!q ? (
        <>
          <div className="genres">
            {[...genres, 'Breakbeat', 'Afro House'].map((k) => (
              <button key={k} onClick={() => search(k)}>
                {k}
              </button>
            ))}
          </div>
          <h2>Tendencias de Audius</h2>
          {loading ? (
            <Loading />
          ) : problem ? (
            <Empty text={problem}>
              <button className="btn" onClick={retry}>
                Reintentar
              </button>
            </Empty>
          ) : (
            <Rows tracks={hot} />
          )}
        </>
      ) : (
        <>
          <div className="chips">
            {[
              'Audius',
              'Biblioteca',
              ...(s.available.musicbrainz ? ['MusicBrainz'] : []),
              ...(s.available.youtube ? ['YouTube'] : []),
            ].map((k) => (
              <button key={k} className={source === k ? 'picked' : ''} onClick={() => setSource(k)}>
                {k}
              </button>
            ))}
            {source !== 'YouTube' && (
              <button onClick={() => tune(!rules)}>
                <SlidersHorizontal size={15} /> Filtros
              </button>
            )}
          </div>
          {source !== 'YouTube' && (
            <div className="tabs">
              {['Todo', 'Canciones', 'Artistas', 'Álbumes', 'Playlists'].map((k) => (
                <button aria-pressed={k === kind} key={k} onClick={() => setKind(k)}>
                  {k}
                </button>
              ))}
            </div>
          )}
          {rules && (
            <div className="formgrid">
              {(
                [
                  ['genre', 'Género'],
                  ['artist', 'Artista'],
                  ['tag', 'Etiqueta'],
                  ['from', 'Desde el año'],
                  ['to', 'Hasta el año'],
                  ['min', 'BPM mín.'],
                  ['max', 'BPM máx.'],
                ] as const
              ).map(([k, label], i) => (
                <label key={k}>
                  {label}
                  <input
                    type={i < 3 ? 'text' : 'number'}
                    value={custom[k] || ''}
                    onChange={(e) =>
                      apply({
                        ...custom,
                        [k]: e.target.value ? (i < 3 ? e.target.value : +e.target.value) : undefined,
                      })
                    }
                  />
                </label>
              ))}
              <button className="btn" onClick={() => apply({})}>
                Limpiar
              </button>
            </div>
          )}
          {busy ? (
            <Loading />
          ) : error ? (
            <Empty text={error} />
          ) : source === 'YouTube' ? (
            <div className="stack">
              <p>Vídeos publicados en YouTube · Enlaces externos</p>
              {videos.map((v) => (
                <a target="_blank" rel="noreferrer" key={v.url} href={v.url}>
                  {v.title} · {v.channel} ↗
                </a>
              ))}
            </div>
          ) : (
            <>
              {natural && <p className="subtle">Reglas activas · {Object.values(r).join(' · ')}</p>}
              {kind === 'Artistas' && profiles.length > 0 && (
                <div className="gallery">
                  {profiles.map((t) => (
                    <a href={'#artist/Audius/' + t.id} key={t.id}>
                      {t.art?.startsWith('https://') ? (
                        <img className="art" loading="lazy" alt="" src={t.art} />
                      ) : (
                        <Art />
                      )}
                      {t.name}
                    </a>
                  ))}
                </div>
              )}
              {['Álbumes', 'Playlists'].includes(kind) && (
                <div className="gallery">
                  {groups
                    .filter((t) => !!t.album === (kind === 'Álbumes'))
                    .map((t) => (
                      <a href={'#set/' + t.id} key={t.id}>
                        {t.art?.startsWith('https://') ? (
                          <img className="art" loading="lazy" alt="" src={t.art} />
                        ) : (
                          <Art />
                        )}
                        {t.name}
                        <small>{t.artist}</small>
                      </a>
                    ))}
                </div>
              )}
              {kind === 'Artistas' &&
                !profiles.length &&
                (artists.length ? (
                  <div className="gallery">
                    {artists.map((t) => (
                      <button key={t.artistId} onClick={() => artist(t)}>
                        <Art t={t} />
                        {t.artist}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Empty text="No aparecen artistas en estos resultados." />
                ))}
              {kind === 'Álbumes' &&
                !groups.some((x) => x.album) &&
                (albums.length ? (
                  <div className="stack">
                    {albums.map((t) => (
                      <details key={t.album}>
                        <summary>
                          {t.album} · {t.artist}
                        </summary>
                        <Rows tracks={tracks.filter((x) => x.album === t.album)} />
                      </details>
                    ))}
                  </div>
                ) : (
                  <Empty text="Estas pistas no indican un álbum. La búsqueda de discografías requiere MusicBrainz." />
                ))}
              {kind === 'Playlists' &&
                (matches.length || !groups.some((x) => !x.album)) &&
                (matches.length ? (
                  <div className="stack">
                    {matches.map((l) => (
                      <a href={'#list/' + l.id} key={l.id}>
                        {l.name}
                      </a>
                    ))}
                  </div>
                ) : (
                  <Empty text="Ninguna de tus playlists coincide." />
                ))}
              {['Todo', 'Canciones'].includes(kind) && (
                <>
                  <div className="line">
                    <h2>Resultados</h2>
                    {tracks.length > 0 && (
                      <button
                        className="subtle"
                        onClick={() =>
                          edit(
                            undefined,
                            tracks.map((t) => t.id),
                          )
                        }
                      >
                        Crear lista
                      </button>
                    )}
                  </div>
                  <Rows tracks={tracks} />
                </>
              )}
              {source !== 'Biblioteca' && (
                <div className="flex gap-2">
                  {page > 0 && (
                    <button className="btn" onClick={() => turn(page - 1)}>
                      Página anterior
                    </button>
                  )}
                  {data.length >= 20 && (
                    <button className="btn" onClick={() => turn(page + 1)}>
                      Siguiente página
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
export function Collection({ page }: { page: string }) {
  const { s, all, edit, act, radar, sync, follow, alert, artist, search } = useWave()
  const [kind, id, aid] = page.split('/'),
    [meta, setMeta] = useState<any>(),
    [extra, set] = useState<Track[]>([]),
    [busy, wait] = useState(false),
    [folder, pick] = useState(''),
    [history, setHistory] = useState<any[]>([]),
    [fault, setFault] = useState('')
  const collection = s.lists.find((l) => l.id === id)
  useEffect(() => {
    if (kind === 'set' && id) {
      wait(true)
      api('catalog?set=' + encodeURIComponent(id))
        .then((x) => {
          setMeta(x)
          set(x.tracks)
        })
        .catch((e) => setFault(e.message))
        .finally(() => wait(false))
    }
    if (kind === 'artist' && aid) {
      wait(true)
      api('catalog?source=' + encodeURIComponent(id) + '&artist=' + encodeURIComponent(aid))
        .then((x) => set(x.tracks))
        .catch((e) => setFault(e.message))
        .finally(() => wait(false))
    }
  }, [page])
  const byIds = (ids: string[]) => ids.map((k) => all.find((t) => t.id === k)!).filter(Boolean)
  if (kind === 'set')
    return busy ? (
      <Loading />
    ) : fault ? (
      <Empty text={fault} />
    ) : (
      <>
        <span className="eyebrow">{meta?.album ? 'Álbum' : 'Playlist'} · Audius</span>
        <h1>{meta?.name}</h1>
        <p>{meta?.artist}</p>
        <div className="actions">
          {extra.some(ready) && <PlayBtn t={extra.find(ready)!} xs={extra} big />}
          {extra.length > 0 && (
            <button
              className="btn"
              onClick={() =>
                edit(
                  undefined,
                  extra.map((t) => t.id),
                )
              }
            >
              Guardar como playlist
            </button>
          )}
        </div>
        <Rows tracks={extra} />
      </>
    )
  if (kind === 'library') {
    const versions = s.tracks.filter((t, i, arr) =>
      arr.some(
        (o, j) =>
          j !== i &&
          norm(t.artist) === norm(o.artist) &&
          (norm(t.title).split(' remix')[0] === norm(o.title).split(' remix')[0] ||
            (t.isrc && t.isrc === o.isrc)),
      ),
    )
    return (
      <>
        <div className="line">
          <h1>Tu biblioteca</h1>
          <button className="btn accent" onClick={() => edit()}>
            <Plus /> Crear
          </button>
        </div>
        <div className="chips">
          <a href="#likes">Me gusta · {s.likes.length}</a>
          <a href="#history">Historial</a>
          <a href="#radar">Radar</a>
          <a href="#memories">Time Machine</a>
        </div>
        <div className="line">
          <h2>Playlists</h2>
          <select aria-label="Carpeta" value={folder} onChange={(e) => pick(e.target.value)}>
            <option value="">Todas las carpetas</option>
            {[...new Set(s.lists.map((l) => l.folder).filter(Boolean))].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        {!s.lists.length && (
          <Empty text="Guarda canciones en una lista o crea una con reglas automáticas.">
            <button className="btn" onClick={() => edit()}>
              Crear playlist
            </button>
          </Empty>
        )}
        <div className="gallery">
          {s.lists
            .filter((l) => !folder || l.folder === folder)
            .map((l) => (
              <a key={l.id} href={'#list/' + l.id}>
                <Art t={byIds(l.ids)[0]} />
                <b>{l.name}</b>
                <small>
                  {l.rule
                    ? 'Inteligente'
                    : l.editor
                      ? 'Colaborativa'
                      : l.visibility === 'friends'
                        ? 'Amigos'
                        : 'Privada'}
                </small>
              </a>
            ))}
        </div>
        <h2>Artistas que sigues</h2>
        {!s.follows.length && (
          <Empty text="Abre una canción y pulsa Seguir artista para recibir sus novedades." />
        )}
        <div className="chips">
          {s.follows.map((f) => (
            <a key={f.id} href={'#artist/' + f.source + '/' + f.id}>
              {f.name}
            </a>
          ))}
        </div>
        <h2>Álbumes guardados</h2>
        <div className="chips">
          {[
            ...new Set(
              s.tracks
                .filter((t) => s.likes.includes(t.id))
                .map((t) => t.album)
                .filter(Boolean),
            ),
          ].map((a) => (
            <button key={a} onClick={() => search(a!)}>
              {a}
            </button>
          ))}
        </div>
        <details>
          <summary>Posibles duplicados y versiones · {versions.length}</summary>
          <Rows tracks={versions} />
        </details>
      </>
    )
  }
  if (kind === 'artist') {
    const tracks = unique([...extra, ...all.filter((t) => t.source === id && t.artistId === aid)]),
      t = tracks[0]
    const name = t?.artist || s.follows.find((f) => f.id === aid)?.name
    return (
      <>
        <h1>{name || 'Artista'}</h1>
        {t && (
          <button className="btn" onClick={() => follow(t)}>
            {s.follows.some((f) => f.id === aid) ? 'Dejar de seguir' : 'Seguir artista'}
          </button>
        )}
        {busy && <Loading />}
        {fault && <p role="alert">{fault}</p>}
        <h2>Canciones</h2>
        <Rows tracks={tracks} />
      </>
    )
  }
  if (kind === 'radar')
    return (
      <>
        <div className="line">
          <h1>Radar</h1>
          <button className="btn" onClick={sync}>
            Actualizar
          </button>
        </div>
        <p>
          Novedades de los artistas que sigues, ordenadas por fecha. Las fichas sin audio se indican en
          la lista.
        </p>
        <Rows tracks={radar} />
      </>
    )
  if (kind === 'list' && collection) {
    const l = collection,
      owner = s.me.id === l.owner
    const tracks = l.rule ? unique([...byIds(l.ids), ...filter(all, l.rule, s)]) : byIds(l.ids)
    return (
      <>
        <span className="eyebrow">
          {l.rule ? 'Playlist inteligente' : l.editor ? 'Playlist colaborativa' : 'Playlist'} ·{' '}
          {l.folder || s.friends.find((f) => f.id === l.owner)?.name || s.me.name}
        </span>
        <h1>{l.name}</h1>
        <div className="actions">
          {tracks.some(ready) && <PlayBtn t={tracks.find(ready)!} xs={tracks} big />}
          {owner && (
            <>
              <button className="btn" onClick={() => edit(l)}>
                Editar
              </button>
              <button
                className="btn"
                onClick={async () => {
                  const v = await api('versions/' + l.id)
                  setHistory(v)
                  if (!v.length) alert('Todavía no hay versiones anteriores')
                }}
              >
                Versiones
              </button>
              <Icon
                title="Eliminar playlist"
                onClick={async () => {
                  if (
                    confirm('¿Eliminar esta playlist y sus versiones?') &&
                    (await act('delete-list', { id: l.id }))
                  )
                    go('library')
                }}
              >
                <Trash2 />
              </Icon>
            </>
          )}
        </div>
        {history.map((v) => (
          <button
            key={v.rev}
            className="btn"
            onClick={async () => {
              await act('list', { ...l, ids: v.ids })
              setHistory([])
            }}
          >
            Restaurar {v.ids.length} pistas · versión {v.rev}
          </button>
        ))}
        <Rows tracks={tracks} list={l} />
      </>
    )
  }
  if (kind === 'list') return <Empty text="La playlist ya no está disponible para esta cuenta." />
  const likes = kind === 'likes',
    xs = likes ? byIds(s.likes) : byIds(s.plays.map((x) => x.track))
  return (
    <>
      <h1>{likes ? 'Me gusta' : 'Historial'}</h1>
      {xs.some(ready) && <PlayBtn t={xs.find(ready)!} xs={xs} big />}
      <Rows tracks={xs} />
    </>
  )
}
export function TrackMenu({ t, close }: { t: Track; close: () => void }) {
  const { s, menu, artist, like, follow, p, act, settings, edit, alert } = useWave()
  const pref = s.prefs,
    [note, setNote] = useState(''),
    [who, setWho] = useState('')
  const lists = s.lists.filter((l) => l.owner === s.me.id || l.editor === s.me.id)
  const toggle = (v: string) =>
    settings({
      blocks: pref.blocks.includes(v) ? pref.blocks.filter((x) => x !== v) : [...pref.blocks, v],
    })
  return (
    <Modal title="Canción" close={close}>
      <div className="trackHead">
        <Art t={t} />
        <div>
          <h3>{t.title}</h3>
          <button
            onClick={() => {
              artist(t)
              close()
            }}
          >
            {t.artist}
          </button>
          <small>
            {[t.album, t.genre, t.year, t.bpm && t.bpm + ' BPM', t.key, time(t.seconds)]
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>
      </div>
      <div className="menuActions">
        {ready(t) ? (
          <>
            <button
              onClick={() => {
                void p.start(t)
                close()
              }}
            >
              <Play /> Reproducir
            </button>
            <button
              onClick={() => {
                p.add(t)
                p.setPanel('Cola')
                close()
              }}
            >
              <ListPlus /> Añadir a la cola
            </button>
          </>
        ) : (
          <p>{t.free ? 'No disponible' : 'Sin audio autorizado en WAVE'}</p>
        )}
        <button onClick={() => like(t)}>
          <Heart />
          {s.likes.includes(t.id) ? 'Quitar de Me gusta' : 'Me gusta'}
        </button>
        {t.artistId && (
          <button onClick={() => follow(t)}>
            <Users />
            {s.follows.some((f) => f.id === t.artistId) ? 'Dejar de seguir' : 'Seguir artista'}
          </button>
        )}
        <details>
          <summary>Añadir a playlist</summary>
          <button
            onClick={() => {
              close()
              edit(undefined, [t.id])
            }}
          >
            + Nueva playlist
          </button>
          {lists.map((l) => (
            <button
              key={l.id}
              onClick={async () => {
                if (await act('list', { ...l, ids: [...new Set([...l.ids, t.id])] })) {
                  close()
                  alert('Guardada en ' + l.name)
                }
              }}
            >
              {l.ids.includes(t.id) && <Check />}
              {l.name}
            </button>
          ))}
        </details>
        {s.friends.length > 0 && (
          <details>
            <summary>Enviar a un amigo o grupo</summary>
            <select aria-label="Destinatario" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Elegir destinatario</option>
              {s.circles
                .filter((g) => g.members.length)
                .map((g) => (
                  <option key={g.id} value={'group-' + g.id}>
                    Grupo · {g.name}
                  </option>
                ))}
              {s.friends.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <input
              placeholder="Mensaje opcional"
              aria-label="Mensaje"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={180}
            />
            {who && (
              <button
                onClick={async () => {
                  if (
                    await act(who.startsWith('group-') ? 'send-circle' : 'send', {
                      track: t.id,
                      id: who.replace(/^group-/, ''),
                      note,
                    })
                  ) {
                    alert('Canción enviada')
                    close()
                  }
                }}
              >
                Enviar
              </button>
            )}
          </details>
        )}
        {ready(t) &&
          s.rooms.map((r) => (
            <button
              key={r.id}
              onClick={async () => {
                if (await act('party', { room: r.id, op: 'add', track: t.id })) {
                  alert('Petición enviada')
                  close()
                }
              }}
            >
              Proponer en {r.name}
            </button>
          ))}
        <details>
          <summary>Organización y preferencias</summary>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault()
              const d = new FormData(e.currentTarget)
              if (
                await settings({
                  tags: { ...pref.tags, [t.id]: String(d.get('tag')) },
                  notes: { ...pref.notes, [t.id]: String(d.get('note')) },
                  volumes: { ...pref.volumes, [t.id]: Number(d.get('vol')) },
                })
              ) {
                close()
                alert('Preferencias guardadas')
              }
            }}
          >
            <label>
              Etiquetas
              <input name="tag" defaultValue={pref.tags[t.id]} maxLength={180} />
            </label>
            <label>
              Nota privada
              <input name="note" defaultValue={pref.notes[t.id]} maxLength={500} />
            </label>
            <label>
              Volumen relativo
              <input
                name="vol"
                type="range"
                min="0"
                max="1"
                step=".05"
                defaultValue={pref.volumes[t.id] ?? 1}
              />
            </label>
            <button className="btn accent" type="submit">
              Guardar
            </button>
          </form>
          {[t.id, t.artist].map((k, i) => (
            <button key={k} onClick={() => toggle(k)}>
              {pref.blocks.includes(k) ? 'Volver a recomendar' : 'Dejar de recomendar'}{' '}
              {i ? 'artista' : 'canción'}
            </button>
          ))}
        </details>
        <a href={t.link} target="_blank" rel="noreferrer">
          <ExternalLink /> Abrir en {t.source}
        </a>
      </div>
    </Modal>
  )
}
export function ListEdit({ list, ids, close }: { list?: List; ids: string[]; close: () => void }) {
  const { s, act } = useWave(),
    [smart, set] = useState(!!list?.rule),
    [error, fail] = useState('')
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const rule = smart
      ? {
          genre: d.genre || undefined,
          tag: d.tag || undefined,
          artist: d.artist || undefined,
          min: Number(d.min) || undefined,
          max: Number(d.max) || undefined,
          from: Number(d.from) || undefined,
          to: Number(d.to) || undefined,
          forgotten: !!d.forgotten,
          remix: !!d.remix,
        }
      : null
    const r = await act('list', {
      id: list?.id,
      rev: list?.rev || 0,
      ids: list?.ids || ids,
      name: d.name,
      folder: d.folder,
      editor: d.editor || null,
      visibility: d.visibility,
      rule,
      expires: d.expires ? new Date(d.expires + 'T23:59').toISOString() : null,
    })
    if (!r) {
      fail('No se pudo guardar la playlist. Revisa los datos o vuelve a abrirla.')
      return
    }
    close()
    go('list/' + (list?.id || r.id))
  }
  return (
    <Modal title={list ? 'Editar playlist' : 'Nueva playlist'} close={close}>
      <form className="stack" onSubmit={submit}>
        <label>
          Nombre
          <input
            autoFocus
            required
            name="name"
            defaultValue={list?.name}
            maxLength={80}
            placeholder="Mi playlist"
          />
        </label>
        <div className="formgrid">
          <label>
            Carpeta
            <input name="folder" maxLength={60} defaultValue={list?.folder} />
          </label>
          <label>
            Visibilidad
            <select name="visibility" defaultValue={list?.visibility}>
              <option value="private">Privada</option>
              {!personal && <option value="friends">Mis amigos</option>}
            </select>
          </label>
          <label>
            Puede editar
            <select name="editor" defaultValue={list?.editor || ''}>
              <option value="">Solo yo</option>
              {s.friends.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Caducidad opcional
            <input type="date" name="expires" defaultValue={list?.expires?.slice(0, 10)} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={smart} onChange={() => set(!smart)} /> Lista inteligente
        </label>
        {smart && (
          <>
            <p>
              Se actualiza con tu biblioteca, tendencias y radar. Las pistas añadidas a mano se
              mantienen.
            </p>
            <div className="formgrid">
              {(['genre', 'tag', 'artist', 'min', 'max', 'from', 'to'] as const).map((k, i) => (
                <label key={k}>
                  {
                    [
                      'Género',
                      'Etiqueta',
                      'Artista',
                      'BPM mín.',
                      'BPM máx.',
                      'Año inicial',
                      'Año final',
                    ][i]
                  }
                  <input type={i < 3 ? 'text' : 'number'} name={k} defaultValue={list?.rule?.[k]} />
                </label>
              ))}
            </div>
            <label className="check">
              <input type="checkbox" name="forgotten" defaultChecked={list?.rule?.forgotten} /> Favoritos
              sin escuchar en 30 días
            </label>
            <label className="check">
              <input type="checkbox" name="remix" defaultChecked={list?.rule?.remix} /> Solo remixes y
              edits
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn accent">
          Guardar playlist
        </button>
      </form>
    </Modal>
  )
}
