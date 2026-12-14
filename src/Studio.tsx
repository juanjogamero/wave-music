import { useEffect, useRef, useState } from 'react'
import { api, saveFile, time } from './client.ts'
import { useWave } from './context.ts'
import { compatible } from './dsp.ts'
import type { analyze } from './dsp.ts'
import { Empty } from './ui.tsx'
type Info = ReturnType<typeof analyze> & { name: string; start: number; end: number; tag: string }
type Deck = {
  a: HTMLAudioElement
  node: GainNode
  source: MediaElementAudioSourceNode
  eq: BiquadFilterNode
  url: string
  worker?: Worker
}
export default function Studio() {
  const { s, p, alert } = useWave(),
    [ok, allow] = useState(false),
    [rights, confirm] = useState(false)
  const [deck, setDeck] = useState<(Info | null)[]>([null, null]),
    [busy, wait] = useState<number[]>([]),
    [mix, fade] = useState(0.5)
  const ctx = useRef<AudioContext | null>(null),
    decks = useRef<Deck[]>([])
  const key = 'wave.dj.' + s.me.id
  const [saved, save] = useState<Omit<Info, 'bins'>[]>(() =>
    JSON.parse(localStorage.getItem(key) || '[]'),
  )
  useEffect(() => {
    void api('studio')
      .then(() => allow(true))
      .catch((e) => alert(e.message))
    return () => {
      for (const d of decks.current) {
        d?.a.pause()
        d?.worker?.terminate()
        if (d?.url) URL.revokeObjectURL(d.url)
      }
      void ctx.current?.close()
    }
  }, [])
  function cross(x: number, seconds = 0.04) {
    fade(x)
    decks.current.forEach((d, i) => {
      if (!d) return
      const now = ctx.current!.currentTime,
        g = d.node.gain
      g.cancelScheduledValues(now)
      g.setValueAtTime(g.value, now)
      g.linearRampToValueAtTime(
        i ? Math.sin((x * Math.PI) / 2) : Math.cos((x * Math.PI) / 2),
        now + seconds,
      )
    })
  }
  async function file(f: File, i: number) {
    if (!ok || !rights || !f) return
    if (f.size > 80000000) return alert('Archivo demasiado grande. Máximo 80 MB por deck.')
    const ac = (ctx.current ??= new AudioContext())
    await ac.resume()
    const a = new Audio(),
      node = ac.createGain(),
      source = ac.createMediaElementSource(a),
      eq = ac.createBiquadFilter()
    eq.type = 'lowshelf'
    eq.frequency.value = 180
    source.connect(eq).connect(node).connect(ac.destination)
    const old = decks.current[i]
    if (old) {
      old.a.pause()
      old.a.remove()
      old.source.disconnect()
      old.node.disconnect()
      old.worker?.terminate()
      URL.revokeObjectURL(old.url)
    }
    const url = URL.createObjectURL(f)
    const d: Deck = { a, node, source, eq, url }
    decks.current[i] = d
    cross(mix)
    a.src = url
    wait((x) => [...x, i])
    patch(i, null)
    try {
      const decoded = await ac.decodeAudioData(await f.arrayBuffer())
      if (decks.current[i] !== d) return
      const mono = decoded.getChannelData(0).slice()
      const w = (d.worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), {
        type: 'module',
      }))
      w.onmessage = (e) => {
        const prev = saved.find((item) => item.name === f.name)
        patch(i, {
          ...e.data,
          name: f.name,
          start: prev?.start || 0,
          end: prev?.end || decoded.duration,
          tag: prev?.tag || '',
        })
        wait((v) => v.filter((n) => n !== i))
        w.terminate()
      }
      w.onerror = () => {
        alert('Error de análisis')
        wait((v) => v.filter((n) => n !== i))
        w.terminate()
      }
      w.postMessage({ data: mono, sr: decoded.sampleRate }, [mono.buffer])
    } catch {
      alert('No se puede decodificar este formato')
      wait((v) => v.filter((n) => n !== i))
    }
  }
  function patch(i: number, d: Info | null) {
    setDeck((v) => v.map((item, k) => (k === i ? d : item)))
  }
  function remember(d: Info) {
    const { bins, ...meta } = d,
      items = [...saved.filter((x) => x.name !== d.name), meta]
    save(items)
    localStorage.setItem(key, JSON.stringify(items))
    alert('Guardado en la sesión local')
  }
  if (!ok) return <Empty text="Comprobando permisos de DJ…" />
  return (
    <>
      <h1>WAVE Studio</h1>
      <p>Dos decks locales. BPM y tonalidad son estimaciones. El audio permanece en este dispositivo.</p>
      <label className="check">
        <input
          type="checkbox"
          checked={rights}
          onChange={(e) => {
            if (!e.target.checked) decks.current.forEach((d) => d?.a.pause())
            confirm(e.target.checked)
          }}
        />
        Tengo permiso para analizar y mezclar estos archivos.
      </label>
      {rights && (
        <div className="decks">
          {['A', 'B'].map((k, i) => {
            const d = deck[i],
              sys = decks.current[i],
              a = sys?.a
            return (
              <section className="deck" key={k}>
                <h2>Deck {k}</h2>
                <input
                  aria-label={'Pista ' + k}
                  type="file"
                  accept="audio/*"
                  onChange={(e) => {
                    if (e.target.files?.[0]) void file(e.target.files[0], i)
                  }}
                />
                {busy.includes(i) && <p>Analizando…</p>}
                {d && (
                  <>
                    <h3>{d.name}</h3>
                    <div className="line">
                      <strong>{d.bpm || '—'} BPM</strong>
                      <strong>
                        {d.key} · {d.camelot}
                      </strong>
                    </div>
                    <svg
                      viewBox="0 0 480 120"
                      className="waveform"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect()
                        a.currentTime = ((e.clientX - rect.left) / rect.width) * a.duration
                      }}
                    >
                      {d.bins.map((v, j) => (
                        <path
                          key={j}
                          stroke="currentColor"
                          d={'M' + j + ' ' + (60 - 58 * v) + 'v' + 116 * v}
                        />
                      ))}
                    </svg>
                    <audio
                      controls
                      ref={(el) => {
                        if (el && a.parentElement !== el.parentElement) {
                          a.controls = true
                          el.parentElement?.appendChild(a)
                          el.hidden = true
                        }
                      }}
                      hidden
                    />
                    <div className="actions">
                      <button
                        className="btn"
                        onClick={() => {
                          p.stop()
                          void ctx.current?.resume()
                          a.currentTime = d.start
                          a.ontimeupdate = () => {
                            if (a.currentTime >= d.end) a.pause()
                          }
                          void a.play()
                        }}
                      >
                        Desde cue
                      </button>
                      <button className="btn" onClick={() => a.pause()}>
                        Pausa
                      </button>
                    </div>
                    <div className="actions">
                      <button
                        className="btn"
                        onClick={() => {
                          if (a.currentTime < d.end) patch(i, { ...d, start: a.currentTime })
                        }}
                      >
                        Entrada · {time(d.start)}
                      </button>
                      <button
                        className="btn"
                        onClick={() => {
                          if (a.currentTime > d.start) patch(i, { ...d, end: a.currentTime })
                        }}
                      >
                        Salida · {time(d.end)}
                      </button>
                    </div>
                    <label>
                      Velocidad
                      <input
                        type="range"
                        min=".8"
                        max="1.2"
                        step=".001"
                        defaultValue="1"
                        onChange={(e) => (a.playbackRate = +e.target.value)}
                      />
                    </label>
                    <label>
                      Graves
                      <input
                        type="range"
                        min="-24"
                        max="12"
                        defaultValue="0"
                        onChange={(e) => (sys.eq.gain.value = +e.target.value)}
                      />
                    </label>
                    <input
                      aria-label={'Etiqueta ' + k}
                      value={d.tag}
                      onChange={(e) => patch(i, { ...d, tag: e.target.value })}
                      placeholder="Etiqueta para la sesión"
                    />
                    <button className="btn" onClick={() => remember(d)}>
                      Guardar pista y cues
                    </button>
                  </>
                )}
              </section>
            )
          })}
        </div>
      )}
      {rights && deck.some(Boolean) && (
        <>
          <label>
            Crossfader · A / B
            <input
              type="range"
              min="0"
              max="1"
              step=".01"
              value={mix}
              onChange={(e) => cross(+e.target.value)}
            />
          </label>
          <div className="actions">
            <button className="btn" onClick={() => cross(0, 5)}>
              Fundir a A · 5 s
            </button>
            <button className="btn" onClick={() => cross(1, 5)}>
              Fundir a B · 5 s
            </button>
          </div>
        </>
      )}
      {deck[0]?.camelot && deck[1]?.camelot && (
        <p>
          {compatible(deck[0].camelot, deck[1].camelot)
            ? 'Compatibilidad armónica sugerida'
            : 'Tonalidades alejadas en Camelot'}
        </p>
      )}
      <h2>Preparación de sesión</h2>
      {saved.map((t, i) => (
        <div className="line setting" key={t.name}>
          <span>
            {t.name} · {t.bpm} BPM · {t.camelot} · {t.tag}
          </span>
          <button
            onClick={() => {
              const l = saved.filter((_, n) => n !== i)
              save(l)
              localStorage.setItem(key, JSON.stringify(l))
            }}
          >
            Quitar
          </button>
        </div>
      ))}
      {!!saved.length && (
        <button className="btn" onClick={() => saveFile(saved, 'wave-sesion.json')}>
          Exportar sesión JSON
        </button>
      )}
    </>
  )
}
