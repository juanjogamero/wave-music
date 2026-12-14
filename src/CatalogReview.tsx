import { useEffect, useState } from 'react'
import { loadIndex, selectVideos, variant, videoId, isVideo, type Video } from './youtube.ts'
import { useWave } from './context.ts'
import { api, personal } from './client.ts'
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
  const { query, search, s } = useWave()
  const [rows, setRows] = useState<Video[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [versions, setVersions] = useState(false)
  const [limit, setLimit] = useState(24)
  const [key, setKey] = useState('')
  const [liveRows, setLiveRows] = useState<Video[]>([])
  const [liveStatus, setLiveStatus] = useState('')
  const [liveBusy, setLiveBusy] = useState(false)
  const [liveQuery, setLiveQuery] = useState('')
  const [nextToken, setNextToken] = useState('')
  const [selected, setSelected] = useState<Video>()
  const q = query.trim()
  async function searchLive(more = false) {
    if (!q || liveBusy || (personal && !key.trim())) return
    setLiveBusy(true)
    if (!more) { setLiveRows([]); setNextToken('') }
    setLiveQuery(q)
    setLiveStatus('')
    try {
      if (personal) {
        const params = new URLSearchParams({ part: 'snippet', type: 'video', videoCategoryId: '10', regionCode: 'ES', maxResults: '50', videoEmbeddable: 'true', q, key: key.trim(), ...(more && liveQuery === q && nextToken ? { pageToken: nextToken } : {}) })
        const response = await fetch('https://www.googleapis.com/youtube/v3/search?' + params, { signal: AbortSignal.timeout(15000), credentials: 'omit' })
        if (!response.ok) throw Error('YouTube API: ' + response.status)
        const data = await response.json()
        const found: Video[] = (data.items || []).filter((x: any) => /^[a-zA-Z0-9_-]{11}$/.test(x.id?.videoId) && /^UC[\w-]{22}$/.test(x.snippet?.channelId)).map((x: any) => ({ id: x.id.videoId, title: x.snippet.title, channel: x.snippet.channelTitle, artist: x.snippet.channelTitle, channelId: x.snippet.channelId, date: x.snippet.publishedAt.slice(0, 10) }))
        setLiveRows(prev => more ? [...new Map([...prev, ...found].map(v => [v.id, v])).values()] : found)
        setNextToken(typeof data.nextPageToken === 'string' ? data.nextPageToken : '')
      } else {
        const result = await api<{ videos: Video[] }>('catalog?' + new URLSearchParams({ source: 'YouTube', q }))
        setLiveRows(result.videos)
      }
      setLiveStatus('Consulta completada. Los resultados son publicaciones musicales, no grabaciones verificadas.')
    } catch (e) {
      setLiveStatus('No se pudo consultar la API de YouTube. Comprueba la clave, las restricciones o la cuota.')
    } finally { setLiveBusy(false) }
  }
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
  useEffect(() => { setLimit(24); setSelected(undefined) }, [q])
  useEffect(() => { setLimit(24) }, [versions])
  const indexed = musicCandidates(rows, q, versions)
  const matches = [...new Map([...(liveQuery === q ? liveRows.filter(v => versions || !variant(v)) : []), ...indexed].map(v => [v.id, v])).values()]
  const artists = [...new Set(musicCandidates(rows, '').map(v => v.artist))].sort((a, b) => a.localeCompare(b))
  const direct = videoId(q)
  return (
    <section>
      <h1>Catálogo musical · revisión</h1>
      <p>Publicaciones musicales candidatas de canales indexados de YouTube. No es el catálogo completo ni una validación de grabaciones originales. Las imágenes son miniaturas de YouTube, no portadas de álbum verificadas.</p>
      <label className="searchbox">
        <input type="search" aria-label="Buscar en el catálogo de revisión" placeholder="Canción o artista" value={query} onChange={e => search(e.target.value)} />
      </label>
      <div className="chips">
        <button className={versions ? 'picked' : ''} aria-pressed={versions} onClick={() => setVersions(!versions)}>Incluir remixes y versiones</button>
      </div>
      {!q && <div className="chips">{artists.map(a => <button key={a} onClick={() => search(a)}>{a}</button>)}</div>}
      <h2>YouTube</h2>
      {personal ? <details><summary>Conectar búsqueda global (YouTube Data API)</summary><p>Introduce una clave de tu proyecto de Google Cloud, restringida a YouTube Data API v3 y al origen web autorizado. No se guarda ni se incorpora al código. Cada búsqueda consume cuota.</p><input type="password" autoComplete="off" aria-label="Clave de YouTube Data API" value={key} onChange={e => setKey(e.target.value)} /><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud Console</a></details> : <p>{s.available.youtube ? 'Fuente YouTube activada en el servidor.' : 'Fuente YouTube no activada en el servidor.'}</p>}
      <button className="btn" disabled={!q || liveBusy || (personal ? !key.trim() : !s.available.youtube)} onClick={() => void searchLive()}>{liveBusy ? 'Consultando YouTube…' : 'Buscar en la API de YouTube'}</button>
      {liveQuery === q && liveStatus && <p role="status">{liveStatus}</p>}
      <p>Escucha mediante el reproductor oficial de YouTube (vídeo visible, posibles anuncios y restricciones). También puedes abrir la publicación en YouTube Music.</p>
      {selected && isVideo(selected.id) && <section className="stack"><div className="line"><h3>{selected.title}</h3><button className="btn" onClick={() => setSelected(undefined)}>Cerrar reproductor</button></div><iframe title={'Reproductor oficial de ' + selected.title} src={'https://www.youtube-nocookie.com/embed/' + selected.id} style={{width: '100%', minWidth: 200, minHeight: 200, aspectRatio: '16 / 9', border: 0}} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /><a href={'https://music.youtube.com/watch?v=' + selected.id} target="_blank" rel="noreferrer">Abrir en YouTube Music</a></section>}
      {direct && <a className="btn" href={'https://www.youtube.com/watch?v=' + direct} target="_blank" rel="noreferrer">Abrir enlace en YouTube</a>}
      {loading && !matches.length ? <Loading /> : error && !matches.length ? <Empty text={error}><button className="btn" onClick={() => setRetry(n => n + 1)}>Reintentar</button></Empty> : <>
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
            <button className="btn" onClick={() => setSelected(v)}>Reproducir aquí</button>
            <a href={'https://www.youtube.com/channel/' + v.channelId} target="_blank" rel="noreferrer">Ver canal</a>
          </article>)}
        </div>
        {personal && liveQuery === q && nextToken && <button className="btn" disabled={liveBusy || !key.trim()} onClick={() => void searchLive(true)}>Más resultados de YouTube API</button>}
        {matches.length > limit && <button className="btn" onClick={() => setLimit(n => n + 24)}>Mostrar más</button>}
      </>}
      {q && !direct && <p><a href={'https://music.youtube.com/search?q=' + encodeURIComponent(q)} target="_blank" rel="noreferrer">Buscar más en YouTube Music</a></p>}
      <h2>Spotify</h2>
      <p>La consulta de Spotify se abre por separado en su servicio oficial. Esta revisión no importa metadatos de Spotify ni reproduce sus pistas.</p>
      <a className="btn" href={q ? 'https://open.spotify.com/search/' + encodeURIComponent(q) : 'https://open.spotify.com/'} target="_blank" rel="noreferrer">Abrir Spotify{q ? ' y buscar' : ''}</a>
    </section>
  )
}
