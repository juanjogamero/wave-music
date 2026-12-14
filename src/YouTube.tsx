import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Play, ChevronLeft, ChevronRight } from 'lucide-react'
import { Modal } from './ui.tsx'
import { loadIndex, selectVideos, variant, videoId, type Video } from './youtube.ts'
import { useWave } from './context.ts'
import { api, personal } from './client.ts'
import { useDevice } from './device.ts'
type PlayerAPI = {
  Player: new (
    element: HTMLIFrameElement,
    config: { events: { onError: (e: { data: number }) => void; onReady: () => void } },
  ) => { destroy: () => void }
}
declare global {
  interface Window {
    YT?: PlayerAPI
    onYouTubeIframeAPIReady?: () => void
  }
}
let script: Promise<PlayerAPI> | undefined
function youtubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!script)
    script = new Promise<PlayerAPI>((resolve, reject) => {
      const el = document.createElement('script')
      const fail = () => {
        el.remove()
        script = undefined
        reject(Error('YouTube no ha respondido'))
      }
      const timer = setTimeout(fail, 15000)
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer)
        if (window.YT?.Player) resolve(window.YT)
        else fail()
      }
      el.onerror = () => {
        clearTimeout(timer)
        fail()
      }
      el.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(el)
    })
  return script
}
function Frame({ v }: { v: Video }) {
  const ref = useRef<HTMLDivElement>(null)
  const [message, set] = useState('Cargando el reproductor oficial…')
  useEffect(() => {
    const el = document.createElement('iframe')
    el.title = v.title
    el.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen'
    el.referrerPolicy = 'strict-origin-when-cross-origin'
    el.allowFullscreen = true
    el.src =
      'https://www.youtube-nocookie.com/embed/' +
      v.id +
      '?' +
      new URLSearchParams({ enablejsapi: '1', playsinline: '1', origin: location.origin, autoplay: '0' })
    ref.current!.append(el)
    let player: InstanceType<PlayerAPI['Player']> | undefined
    const timer = setTimeout(
      () => set('Si el reproductor no responde, abre el vídeo en YouTube.'),
      14000,
    )
    void youtubeAPI()
      .then((yt) => {
        if (!el.isConnected) return
        player = new yt.Player(el, {
          events: {
            onReady: () => {
              clearTimeout(timer)
              set('')
            },
            onError: (e) => {
              clearTimeout(timer)
              set(
                'YouTube no permite reproducir este vídeo aquí (' +
                  e.data +
                  '). Prueba el enlace externo.',
              )
            },
          },
        })
      })
      .catch(() => set('Usa los controles del vídeo o el enlace externo.'))
    return () => {
      clearTimeout(timer)
      player?.destroy()
      el.remove()
    }
  }, [v.id])
  return (
    <>
      <div className="ytFrame" ref={ref} />
      {message && <small role="status">{message}</small>}
    </>
  )
}
const watch = (id: string) => 'https://www.youtube.com/watch?v=' + id
export function Videos({
  query,
  compact = false,
  onMore,
}: {
  query: string
  compact?: boolean
  onMore?: () => void
}) {
  const { p, s } = useWave(),
    device = useDevice()
  const [items, set] = useState<Video[]>([]),
    [loading, wait] = useState(true),
    [failed, fail] = useState(false),
    [active, open] = useState<Video>(),
    [hide, filter] = useState(false),
    [limit, more] = useState(24)
  const direct = videoId(query)
  useEffect(() => {
    let alive = true
    wait(true)
    fail(false)
    const timer = setTimeout(
      () => {
        const read = personal
          ? loadIndex()
          : api('catalog?' + new URLSearchParams({ source: 'YouTube', q: query })).then((x) => x.videos)
        void read
          .then((rows) => {
            if (alive) set(rows)
          })
          .catch(() => {
            if (alive) fail(true)
          })
          .finally(() => {
            if (alive) wait(false)
          })
      },
      personal ? 0 : 900,
    )
    return () => {
      clearTimeout(timer)
      alive = false
    }
  }, [query])
  const rows = (personal || direct ? selectVideos(items, query) : items).filter(
    (v) => !hide || !variant(v),
  )
  const selected = active ? rows.findIndex((x) => x.id === active.id) : -1
  const show = (v: Video) => {
    if (p.busy) p.stop()
    else if (p.playing) p.toggle()
    open(v)
  }
  const music = 'https://music.youtube.com/search?q=' + encodeURIComponent(query)
  if (compact && !rows.length)
    return loading ? null : (
      <div className="actions">
        <a className="btn" href={music} target="_blank" rel="noreferrer">
          Buscar en YouTube Music ↗
        </a>
      </div>
    )
  return (
    <section className="youtube">
      <div className="line">
        <h2>YouTube {rows.length > 0 && <small>· {rows.length}</small>}</h2>
        {compact ? (
          <button className="subtle" onClick={onMore}>
            Ver todos
          </button>
        ) : (
          <button aria-pressed={hide} className="btn" onClick={() => filter(!hide)}>
            {hide ? 'Mostrar remixes' : 'Ocultar remixes'}
          </button>
        )}
      </div>
      {!compact && (
        <p>
          {personal
            ? 'Publicaciones de canales seleccionados, incluidos clips. '
            : 'Resultados de YouTube Data API. '}
          El vídeo se abre en el reproductor oficial y puede incluir anuncios. El filtro explícito de
          WAVE no se aplica a YouTube.
        </p>
      )}
      {loading && !direct ? (
        <p>Consultando publicaciones…</p>
      ) : (
        !rows.length && (
          <p>
            {failed ? 'No se ha podido cargar el índice.' : 'Sin coincidencias en esta selección.'} Busca
            en YouTube Music o pega un enlace de vídeo en el buscador de WAVE.
          </p>
        )
      )}
      <div className="videoGrid">
        {rows.slice(0, compact ? 4 : limit).map((v) => (
          <button key={v.id} onClick={() => show(v)}>
            <span className="poster">
              {!device.compactArt && !s.prefs.private && !direct && (
                <img
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  src={'https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg'}
                />
              )}
              <Play size={22} fill="white" />
            </span>
            <b>{v.title}</b>
            <small>
              {v.channel}
              {v.date ? ' · ' + v.date.slice(0, 4) : ''}
            </small>
          </button>
        ))}
      </div>
      <div className="actions">
        {!compact && limit < rows.length && (
          <button className="btn" onClick={() => more(limit + 24)}>
            Ver más vídeos
          </button>
        )}
        {!direct && (
          <a href={music} target="_blank" rel="noreferrer">
            Buscar en YouTube Music <ArrowUpRight size={16} />
          </a>
        )}
      </div>
      {!compact && (
        <small>
          Al abrir un vídeo se conecta con Google.{' '}
          <a href="https://www.youtube.com/t/terms" rel="noreferrer" target="_blank">
            Condiciones de YouTube
          </a>{' '}
          ·{' '}
          <a href="https://policies.google.com/privacy" rel="noreferrer" target="_blank">
            Privacidad de Google
          </a>
        </small>
      )}
      {active && (
        <Modal title="YouTube" close={() => open(undefined)}>
          <Frame key={active.id} v={active} />
          <h3>{active.title}</h3>
          <p>{active.channel} · Reproducción de YouTube con vídeo visible. Puede contener anuncios.</p>
          <div className="actions">
            {selected > 0 && (
              <button className="btn" onClick={() => show(rows[selected - 1])}>
                <ChevronLeft /> Anterior
              </button>
            )}
            {selected >= 0 && selected + 1 < rows.length && (
              <button className="btn" onClick={() => show(rows[selected + 1])}>
                Siguiente <ChevronRight />
              </button>
            )}
            <a className="btn" href={watch(active.id)} target="_blank" rel="noreferrer">
              Abrir en YouTube ↗
            </a>
          </div>
        </Modal>
      )}
    </section>
  )
}
