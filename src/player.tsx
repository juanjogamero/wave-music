import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  ListMusic,
  PanelRight,
  ChevronDown,
  Maximize2,
  Timer,
  Heart,
  GripVertical,
  MicVocal,
  Trash2,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import type { Track, State } from './model.ts'
import { useDevice } from './device.ts'
import { ready, recommend } from './discover.ts'
import { api, time } from './client.ts'
import { Art, Icon, Empty } from './ui.tsx'
import { LyricsPanel } from './LyricsPanel.tsx'
import { Media } from './media.ts'
export function useEngine(state: State, alert: (x: string) => void, refresh: () => void, hot: Track[]) {
  const device = useDevice()
  const allowed = (t: Track) => ready(t) && (device.explicit || !t.explicit)
  const [audio] = useState(() => new Media())
  const [queue, setQueue] = useState<Track[]>([]),
    [index, setIndex] = useState(-1),
    [playing, setPlaying] = useState(false),
    [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0),
    [length, setLength] = useState(0),
    [repeat, setRepeat] = useState(0),
    [shuffle, setShuffle] = useState(false),
    [volume, setVolume] = useState(state.prefs.modes[state.prefs.mode].volume)
  const [full, setFull] = useState(false),
    [panel, setPanel] = useState(''),
    [deadline, setDeadline] = useState(0)
  const generation = useRef(0),
    last = useRef(0),
    heard = useRef(0),
    saved = useRef(0),
    listen = useRef(''),
    attempt = useRef<() => void>(() => {}),
    heartbeat = useRef(0)
  const current = queue[index] as Track | undefined
  const pref = state.prefs
  const session = useRef({ private: pref.private, mode: pref.mode })
  const record = () => {
    const seconds = Math.floor(heard.current)
    if (
      !current ||
      !listen.current ||
      pref.private ||
      session.current.private ||
      seconds <= saved.current ||
      seconds < 1
    )
      return
    saved.current = seconds
    void api('action/play', {
      track: current.id,
      id: listen.current,
      seconds,
      mode: session.current.mode,
    })
      .then(refresh)
      .catch(() => {
        saved.current = 0
      })
  }
  useEffect(() => {
    if (pref.private) session.current.private = true
  }, [pref.private])
  useEffect(() => {
    const stored = localStorage.getItem('wave.volume')
    setVolume(
      device.keepVolume && stored !== null
        ? Math.min(1, Math.max(0, Number(stored) || 0))
        : pref.modes[pref.mode].volume,
    )
  }, [pref.mode, pref.modes[pref.mode].volume, device.keepVolume])
  useEffect(() => {
    if (!device.explicit && current?.explicit) stop()
  }, [device.explicit, current])

  useEffect(() => {
    audio.volume = volume * (current ? (pref.volumes[current.id] ?? 1) : 1)
  }, [current, volume, pref.volumes])
  function stop() {
    generation.current++
    record()
    audio.onerror = null
    audio.onwaiting = null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
    setPlaying(false)
    setBusy(false)
    listen.current = ''
    clearTimeout(heartbeat.current)
  }
  async function start(t: Track, list: Track[] = [t], at?: number) {
    if (!device.explicit && t.explicit) {
      alert('Contenido explícito desactivado en Configuración')
      return
    }
    if (!ready(t)) {
      alert('No hay audio habilitado para esta grabación')
      return
    }
    stop()
    const gen = generation.current
    const valid = list.filter(allowed)
    setQueue(valid)
    const idx =
      (at !== undefined && valid[at]?.id === t.id ? at : undefined) ??
      Math.max(
        0,
        valid.findIndex((x) => x.id === t.id),
      )
    setIndex(idx)
    setProgress(0)
    setLength(t.seconds)
    setBusy(true)
    heard.current = saved.current = last.current = 0
    listen.current = crypto.randomUUID()
    session.current = { private: pref.private, mode: pref.mode }
    try {
      const { urls, embeds = [] } = await api<{ urls: string[]; embeds?: string[] }>('v1/playback/resolve', {recordingId:t.id,territory:'ES'})
      // Primero el audio directo; si no lo hay, los vídeos de YouTube que devuelve el servidor.
      const items = [...urls.map((url) => ({ url })), ...embeds.map((video) => ({ video }))]
      // Precalienta en el servidor la siguiente pista de la cola para que arranque antes.
      const next = valid[idx + 1]
      if (next) void api('v1/playback/resolve', { recordingId: next.id, territory: 'ES' }).catch(() => {})
      if (gen !== generation.current) return
      let i = 0,
        from = 0
      const load = () => {
        if (gen !== generation.current) return
        clearTimeout(heartbeat.current)
        if (i >= items.length) {
          setBusy(false)
          setPlaying(false)
          // 101 y 150: el titular (normalmente un sello) no permite reproducirlo fuera de YouTube.
          const blocked = [101, 150].includes((audio.error as { code?: number } | null)?.code ?? 0)
          alert(
            blocked
              ? 'Su sello no permite reproducir esta canción fuera de YouTube. Prueba otra versión.'
              : 'Audio no disponible. Puedes volver a intentarlo.',
          )
          void api('failure', { reason: 'Audio no disponible' }).catch(() => {})
          return
        }
        const pass = ++i
        const failed = () => {
          if (pass !== i || gen !== generation.current) return
          from = Math.max(from, audio.currentTime || 0)
          load()
        }
        audio.onerror = failed
        audio.onloadedmetadata = () => {
          if (from > 0 && from < audio.duration) audio.currentTime = from
          setLength(audio.duration || t.seconds)
        }
        const item = items[i - 1]
        if ('video' in item) void audio.playVideo(item.video)
        else audio.src = item.url
        heartbeat.current = window.setTimeout(failed, 25000)
        void audio.play().catch((e) => {
          if (gen !== generation.current || pass !== i) return
          if (e.name === 'NotAllowedError') {
            clearTimeout(heartbeat.current)
            setBusy(false)
            alert('Pulsa reproducir para iniciar el audio')
          } else if (e.name !== 'AbortError') failed()
        })
      }
      attempt.current = load
      audio.onwaiting = () => {
        setBusy(true)
        clearTimeout(heartbeat.current)
        heartbeat.current = window.setTimeout(() => attempt.current(), 25000)
      }
      load()
    } catch (e) {
      if (gen === generation.current) {
        setBusy(false)
        alert((e as Error).message)
      }
    }
  }
  function step(delta: number, auto = false) {
    if (!current) return
    if (delta < 0 && device.jumpBack && audio.currentTime > 3) {
      seek(0)
      return
    }
    let n = index + delta
    if (auto && repeat === 2) n = index
    else if (shuffle && delta === 1 && queue.length > 1)
      n = (index + 1 + Math.floor(Math.random() * (queue.length - 1))) % queue.length
    if (n >= queue.length && auto && !repeat) {
      if (device.autoplay) {
        const next = recommend(hot, state).filter((t) => allowed(t) && !queue.some((q) => q.id === t.id))
        if (next.length) {
          void start(next[0], [...queue, ...next], queue.length)
          return
        }
      }
      record()
      setPlaying(false)
      return
    }
    n = (n + queue.length) % queue.length
    for (let i = 0; i < queue.length; i++) {
      if (allowed(queue[n])) {
        void start(queue[n], queue, n)
        return
      }
      n = (n + delta + queue.length) % queue.length
    }
    alert('No hay pistas permitidas en la cola')
  }
  function toggle() {
    if (!current) return
    if (audio.paused) {
      if (!audio.getAttribute('src') || audio.error || audio.ended) {
        void start(current, queue, index)
        return
      }
      void audio.play().catch(() => alert('No se pudo reanudar la reproducción'))
    } else audio.pause()
  }
  function seek(n: number) {
    if (Number.isFinite(audio.duration)) {
      last.current = audio.currentTime = Math.max(0, Math.min(n, audio.duration))
      setProgress(last.current)
    }
  }
  const refs = useRef({ record, step, toggle, seek, shortcuts: device.shortcuts })
  refs.current = { record, step, toggle, seek, shortcuts: device.shortcuts }
  useEffect(() => {
    audio.onplaying = () => {
      clearTimeout(heartbeat.current)
      setBusy(false)
      setPlaying(true)
    }

    const pause = () => {
      clearTimeout(heartbeat.current)
      setBusy(false)
      setPlaying(false)
      refs.current.record()
    }
    audio.addEventListener('pause', pause)
    audio.ontimeupdate = () => {
      const pos = audio.currentTime,
        d = pos - last.current
      if (d > 0 && d <= 2 && !audio.seeking) heard.current += d
      last.current = pos
      setProgress(pos)
      if (heard.current - saved.current >= 15) refs.current.record()
    }
    audio.onended = () => refs.current.step(1, true)
    const key = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.closest('button,input,textarea,select,a,dialog,[contenteditable]') ||
        e.ctrlKey ||
        e.metaKey
      )
        return
      if (!refs.current.shortcuts) return
      if (e.code === 'Space') {
        e.preventDefault()
        refs.current.toggle()
      }
      if (e.altKey && e.key === 'ArrowRight') refs.current.step(1)
      if (e.key === 'Escape') {
        setFull(false)
        setPanel('')
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      audio.removeEventListener('pause', pause)
      stop()
    }
  }, [audio])
  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return
    const ms = navigator.mediaSession
    ms.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist,
      album: current.album || current.source,
      artwork: current.cover ? [{ src: current.cover }] : [],
    })
    for (const a of ['play', 'pause', 'nexttrack', 'previoustrack', 'seekto'] as const)
      try {
        ms.setActionHandler(a, (e) => {
          if (a === 'play' || a === 'pause') {
            if ((a === 'play') === audio.paused) refs.current.toggle()
          } else if (a === 'seekto') refs.current.seek(e.seekTime || 0)
          else refs.current.step(a === 'nexttrack' ? 1 : -1)
        })
      } catch {
        /* El sistema puede implementar solo algunos controles. */
      }
    return () => {
      ms.metadata = null
    }
  }, [current, audio])
  useEffect(() => {
    if (!deadline) return
    const id = setTimeout(() => {
      audio.pause()
      setDeadline(0)
    }, deadline - Date.now())
    return () => clearTimeout(id)
  }, [deadline, audio])
  function add(t: Track) {
    if (!allowed(t)) return
    setQueue((q) => [...q, t])
    alert('Añadida a la cola')
  }
  function move(a: number, b: number) {
    if (a <= index || b <= index || b >= queue.length) return
    const q = [...queue]
    q.splice(b, 0, ...q.splice(a, 1))
    setQueue(q)
  }
  return {
    playing,
    progress,
    queue,
    index,
    current,
    repeat,
    shuffle,
    volume,
    full,
    panel,
    length,
    busy,
    deadline,
    setDeadline,
    start,
    stop,
    seek,
    toggle,
    step,
    move,
    add,
    setFull,
    setPanel,
    setRepeat,
    setShuffle,
    setVolume: (v: number) => {
      if (device.keepVolume) localStorage.setItem('wave.volume', String(v))
      setVolume(v)
    },
    remove: (n: number) => {
      if (n > index) setQueue((q) => q.filter((_, i) => i !== n))
    },
  }
}
export type Engine = ReturnType<typeof useEngine>
export function Player({ p, liked, like }: { p: Engine; liked: boolean; like: () => void }) {
  const t = p.current,
    point = useRef([0, 0])
  const [lyrics, showLyrics] = useState(false)
  const lyricsButton = <Icon title="Letras y karaoke" on={lyrics} onClick={() => showLyrics(true)}><MicVocal /></Icon>
  const controls = (
    <div className="controls">
      <Icon title="Aleatorio" on={p.shuffle} onClick={() => p.setShuffle(!p.shuffle)}>
        <Shuffle />
      </Icon>
      <Icon title="Anterior" onClick={() => (p.progress > 4 ? p.seek(0) : p.step(-1))}>
        <SkipBack fill="currentColor" />
      </Icon>
      <Icon title={p.playing ? 'Pausar' : 'Reproducir'} className="primaryPlay" onClick={p.toggle}>
        {p.busy ? (
          <i className="spin" />
        ) : p.playing ? (
          <Pause fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
      </Icon>
      <Icon title="Siguiente" onClick={() => p.step(1)}>
        <SkipForward fill="currentColor" />
      </Icon>
      <Icon
        title={['Repetición desactivada', 'Repetir cola', 'Repetir canción'][p.repeat]}
        on={p.repeat > 0}
        onClick={() => p.setRepeat((p.repeat + 1) % 3)}
      >
        {p.repeat === 2 ? <Repeat1 /> : <Repeat />}
      </Icon>
    </div>
  )
  const slider = (
    <div className="progress">
      <span>{time(p.progress)}</span>
      <input
        aria-label="Posición"
        type="range"
        min="0"
        max={p.length || 1}
        step=".1"
        value={p.progress}
        onChange={(e) => p.seek(+e.target.value)}
        style={{ '--value': (100 * p.progress) / (p.length || 1) + '%' } as any}
      />
      <span>{time(p.length)}</span>
    </div>
  )
  const heart = (
    <Icon title={liked ? 'Quitar de Me gusta' : 'Me gusta'} on={liked} onClick={like}>
      <Heart fill={liked ? 'currentColor' : 'none'} />
    </Icon>
  )
  const timer = (
    <label title="Temporizador" className={'timer ' + (p.deadline ? 'active' : '')}>
      <Timer />
      <select
        aria-label="Temporizador"
        value={p.deadline ? 'on' : ''}
        onChange={(e) => p.setDeadline(e.target.value ? Date.now() + 60000 * Number(e.target.value) : 0)}
      >
        <option value="">Sin temporizador</option>
        {p.deadline ? (
          <option value="on">Hasta {new Date(p.deadline).toLocaleTimeString()}</option>
        ) : null}
        {[10, 20, 30, 45, 60, 90].map((n) => (
          <option key={n} value={n}>
            {n} minutos
          </option>
        ))}
      </select>
    </label>
  )
  if (!t) return null
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      point.current = [e.touches[0].clientX, e.touches[0].clientY]
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const dx = e.changedTouches[0].clientX - point.current[0],
        dy = e.changedTouches[0].clientY - point.current[1]
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) p.step(dx < 0 ? 1 : -1)
      else if (Math.abs(dy) > 55) p.setFull(dy < 0)
    },
  }
  return (
    <>
      <footer className="player" aria-label="Reproductor">
        <div className="now">
          <button className="nowDetail" onClick={() => p.setFull(true)} {...swipe}>
            <Art t={t} />
            <span>
              <b>{t.title}</b>
              <small>{t.artist}{t.licenseUrl ? ' · Jamendo · CC' : ''}</small>
            </span>
          </button>
          {heart}
        </div>
        <div className="transport">
          {controls}
          {slider}
        </div>
        <div className="tools">
          {timer}
          {lyricsButton}
          <Icon
            title="Cola"
            on={p.panel === 'Cola'}
            onClick={() => p.setPanel(p.panel === 'Cola' ? '' : 'Cola')}
          >
            <ListMusic />
          </Icon>
          <Icon
            title="Reproduciendo"
            on={!!p.panel && p.panel !== 'Cola'}
            onClick={() => p.setPanel(p.panel === 'Reproduciendo' ? '' : 'Reproduciendo')}
          >
            <PanelRight />
          </Icon>
          <Icon title="Silenciar" onClick={() => p.setVolume(p.volume ? 0 : 0.8)}>
            {p.volume ? <Volume2 /> : <VolumeX />}
          </Icon>
          <input
            aria-label="Volumen"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={p.volume}
            onChange={(e) => p.setVolume(+e.target.value)}
            style={{ '--value': p.volume * 100 + '%' } as any}
          />
          <Icon title="Pantalla completa" onClick={() => p.setFull(true)}>
            <Maximize2 />
          </Icon>
        </div>
      </footer>
      {p.full && (
        <section aria-label="Reproduciendo ahora" className="fullscreen">
          <div className="wash" style={{ backgroundImage: 'url("' + encodeURI(t.cover || '') + '")' }} />
          <div className="fullInner">
            <div className="line">
              <Icon title="Minimizar" onClick={() => p.setFull(false)}>
                <ChevronDown />
              </Icon>
              <span className="eyebrow">Reproduciendo</span>
              {timer}
            </div>
            <div {...swipe}>
              <Art t={t} className="fullArt" />
            </div>
            <div className="line">
              <div>
                <h2>{t.title}</h2>
                <p>{t.artist}</p>
              </div>
              {heart}
            </div>
            {slider}
            {controls}
            <div className="line">
              {lyricsButton}
              <a href={t.link} rel="noreferrer" target="_blank">
                {t.source} ↗
              </a>
              {t.licenseUrl && <a href={t.licenseUrl} target="_blank" rel="noreferrer">Licencia CC</a>}
              <button
                onClick={() => {
                  p.setPanel('Cola')
                  p.setFull(false)
                }}
              >
                Ver cola
              </button>
            </div>
          </div>
        </section>
      )}
      {lyrics && <LyricsPanel key={t.id} track={t} progress={p.progress} seek={p.seek} playing={p.playing} toggle={p.toggle} close={() => showLyrics(false)} />}
    </>
  )
}
export function Queue({ p }: { p: Engine }) {
  const drag = useRef(0)
  return (
    <>
      {p.current && (
        <>
          <Art t={p.current} className="panelArt" />
          <h3>{p.current.title}</h3>
          <a target="_blank" rel="noreferrer" href={p.current.link}>
            {p.current.artist} · {p.current.source} ↗
          </a>
          {p.current.licenseUrl && <a href={p.current.licenseUrl} target="_blank" rel="noreferrer">Licencia CC</a>}
        </>
      )}
      <h3>A continuación</h3>
      {p.queue.length <= p.index + 1 && <Empty text="Añade canciones desde el menú de cada pista." />}
      {p.queue.map(
        (t, i) =>
          i > p.index && (
            <div
              key={i}
              className="line songSm"
              draggable
              onDragStart={() => (drag.current = i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => p.move(drag.current, i)}
            >
              <GripVertical size={15} />
              <button onClick={() => p.start(t, p.queue, i)}>{t.title}</button>
              {i > p.index + 1 && (
                <Icon title="Subir" onClick={() => p.move(i, i - 1)}>
                  <ArrowUp />
                </Icon>
              )}
              {i < p.queue.length - 1 && (
                <Icon title="Bajar" onClick={() => p.move(i, i + 1)}>
                  <ArrowDown />
                </Icon>
              )}
              <Icon title="Quitar" onClick={() => p.remove(i)}>
                <Trash2 />
              </Icon>
            </div>
          ),
      )}
    </>
  )
}
