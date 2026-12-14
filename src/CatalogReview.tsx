import { useEffect, useState } from 'react'
import { loadIndex, selectVideos, variant, videoId, type Video } from './youtube.ts'
import { useWave } from './context.ts'
import { Loading, Empty } from './ui.tsx'

// Channel publications are candidates, not verified recordings or album artwork.
export function musicCandidates(items: Video[], query: string, versions = false) {
  const rows = query.trim() ? selectVideos(items, query) : [...items].sort((a, b) => b.date.localeCompare(a.date))
  const seen = new Set<string>()
  return rows.filter(v => {
    if (!v.channelId || seen.has(v.id)) return false
    if (!versions && variant(v)) return false
    if (/\b(teaser|trailer|entrevista|behind the scenes|making of|vlog|shorts|ya disponible)\b/i.test(v.title)) return false
    if (!/\s[-–—]\s|\b(official audio|audio oficial|video oficial|official video|visualizer|lyric video)\b/i.test(v.title)) return false
    seen.add(v.id)
    return true
  })
}

export function CatalogReview() {
  const { query: initialQuery } = useWave()
  const [query, search] = useState(initialQuery)
  const [rows, setRows] = useState<Video[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [versions, setVersions] = useState(false)
  const [limit, setLimit] = useState(24)
  const q = query.trim()
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    loadIndex().then(items => {
      if (active) setRows(items)
    }).catch(() => {
      if (active) setError('No se pudo cargar el índice de YouTube.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [retry])
  useEffect(() => { setLimit(24) }, [q, versions])
  const matches = musicCandidates(rows, q, versions)
  const artists = [...new Set(musicCandidates(rows, '').map(v => v.artist))].sort((a, b) => a.localeCompare(b))
  const direct = videoId(q)
  return (
    <section>
      <h1>Catálogo musical · revisión</h1>
      <p>Publicaciones musicales candidatas de canales indexados de YouTube. No es el catálogo completo ni una validación de grabaciones originales. Las imágenes son miniaturas de YouTube, no portadas de álbum verificadas.</p>
      <label className="mobileSearch">
        <input type="search" aria-label="Buscar en el catálogo de revisión" placeholder="Canción o artista" value={query} onChange={e => search(e.target.value)} />
      </label>
      <div className="chips">
        <button className={versions ? 'picked' : ''} aria-pressed={versions} onClick={() => setVersions(!versions)}>Incluir remixes y versiones</button>
      </div>
      {!q && <div className="chips">{artists.map(a => <button key={a} onClick={() => search(a)}>{a}</button>)}</div>}
      <h2>YouTube</h2>
      <p>La reproducción se abre en YouTube; no se extrae audio ni se oculta el reproductor.</p>
      {direct && <a className="btn" href={'https://www.youtube.com/watch?v=' + direct} target="_blank" rel="noreferrer">Abrir enlace en YouTube</a>}
      {loading ? <Loading /> : error ? <Empty text={error}><button className="btn" onClick={() => setRetry(n => n + 1)}>Reintentar</button></Empty> : <>
        <p>{matches.length} publicaciones candidatas</p>
        {!matches.length && <Empty text="No hay coincidencias en el índice parcial." />}
        <div className="discoverGrid">
          {matches.slice(0, limit).map(v => <article className="card" key={v.id}>
            <a href={'https://www.youtube.com/watch?v=' + v.id} target="_blank" rel="noreferrer">
              <img src={'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'} alt={'Miniatura de ' + v.title} loading="lazy" />
              <b>{v.title}</b>
            </a>
            <button className="artist" onClick={() => search(v.artist)}>{v.artist}</button>
            <small>{v.date} · YouTube</small>
            <a href={'https://www.youtube.com/channel/' + v.channelId} target="_blank" rel="noreferrer">Ver canal</a>
          </article>)}
        </div>
        {matches.length > limit && <button className="btn" onClick={() => setLimit(n => n + 24)}>Mostrar más</button>}
      </>}
      {q && !direct && <p><a href={'https://www.youtube.com/results?search_query=' + encodeURIComponent(q)} target="_blank" rel="noreferrer">Buscar más en YouTube</a></p>}
      <h2>Spotify</h2>
      <p>La consulta de Spotify se abre por separado en su servicio oficial. Esta revisión no importa metadatos de Spotify ni reproduce sus pistas.</p>
      <a className="btn" href={q ? 'https://open.spotify.com/search/' + encodeURIComponent(q) : 'https://open.spotify.com/'} target="_blank" rel="noreferrer">Abrir Spotify{q ? ' y buscar' : ''}</a>
    </section>
  )
}
