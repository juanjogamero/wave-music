import { useEffect, useRef, useState } from 'react'
import { Play, Search, X, ExternalLink } from 'lucide-react'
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

export function CatalogReview({ view = 'search' }: { view?: string }) {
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
  const home = view === 'home', explore = view === 'explore', radar = view === 'radar'
  const searching = !home && !explore && !radar
  const q = searching ? query.trim() : ''
  const [tab, setTab] = useState('Todo')
  const [spot, setSpot] = useState(0)
  const playerRef = useRef<HTMLElement>(null)
  useEffect(() => { setTab('Todo') }, [q])
  useEffect(() => { if (selected) playerRef.current?.scrollIntoView({ block: 'nearest' }) }, [selected])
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
  const thumbnail = (v: Video) => 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'
  const play = (v: Video) => setSelected(v)
  const artistCards = [...new Map((q ? matches : musicCandidates(rows, '')).map(v => [v.artist, v])).values()]
  const heroPool = matches.slice(0, 5)
  const hero = heroPool[spot % Math.max(1, heroPool.length)]
  const title = home ? 'Inicio' : explore ? 'Explorar' : radar ? 'Novedades' : 'Buscar'
  const card = (v: Video) => (
    <article className="card waveCatalogCard" key={v.id}>
      <div className="artBox">
        <button type="button" aria-label={'Abrir ' + v.title} onClick={() => play(v)}>
          <img className="art" src={thumbnail(v)} alt={'Miniatura de ' + v.title} loading="lazy" />
        </button>
        <button className="roundPlay" aria-label="Reproducir aquí" title={'Reproducir ' + v.title} onClick={() => play(v)}><Play size={19} fill="currentColor" /></button>
      </div>
      <button className="one" title={v.title} onClick={() => play(v)}>{v.title}</button>
      <button className="artist" onClick={() => search(v.artist)}>{v.artist}</button>
    </article>
  )
  const rail = (name: string, videos: Video[]) => videos.length > 0 && (
    <section className="railWrap waveCatalogRail" aria-label={name}>
      <div className="line"><h2>{name}</h2><button className="subtle" onClick={() => search('')}>Ver todo</button></div>
      <div className="rail">{videos.map(card)}</div>
    </section>
  )
  const artistRail = (name: string) => artistCards.length > 0 && (
    <section className="railWrap waveCatalogArtists" aria-label={name}>
      <div className="line"><h2>{name}</h2></div>
      <div className="rail">{artistCards.slice(0, 18).map(v => (
        <article className="card" key={v.artist}>
          <button className="waveArtistArt" aria-label={'Buscar ' + v.artist} onClick={() => search(v.artist)}><img className="art" src={thumbnail(v)} alt="" loading="lazy" /></button>
          <button className="one" onClick={() => search(v.artist)}>{v.artist}</button><small>Artista · YouTube</small>
        </article>
      ))}</div>
    </section>
  )
  return (
    <section className="waveCatalog">
      {!home && <h1>{title}</h1>}
      {searching && <>
        <label className="mobileSearch waveCatalogSearch"><Search size={20} /><input type="search" aria-label="Buscar en WAVE" placeholder="Canciones, artistas, álbumes…" value={query} onChange={e => search(e.target.value)} /></label>
        <div className="chips searchFilters">
          <button className={versions ? 'picked' : ''} aria-pressed={versions} onClick={() => setVersions(!versions)}>Incluir versiones y remixes</button>
          {q && (personal ? !!key.trim() : s.available.youtube) && <button className="picked" disabled={liveBusy} onClick={() => void searchLive()}>{liveBusy ? 'Consultando YouTube…' : 'Buscar en la API de YouTube'}</button>}
        </div>
        {!!q && <div className="tabs" aria-label="Tipo de resultado">{['Todo', 'Canciones', 'Artistas', 'Álbumes', 'Playlists'].map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>}
      </>}
      {home && <div className="chips"><button className="picked" onClick={() => setVersions(false)}>Todo</button><button onClick={() => search('')}>Música</button><button className={versions ? 'picked' : ''} onClick={() => setVersions(!versions)}>Remixes</button></div>}
      {selected && isVideo(selected.id) && <section ref={playerRef} className="waveCatalogPlayer stack" aria-label="Reproductor de YouTube"><div className="line"><div><h3>{selected.title}</h3><small>{selected.artist} · YouTube</small></div><button className="icon" aria-label="Cerrar reproductor" onClick={() => setSelected(undefined)}><X /></button></div><iframe title={'Reproductor oficial de ' + selected.title} src={'https://www.youtube-nocookie.com/embed/' + selected.id} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /><a className="btn" href={'https://music.youtube.com/watch?v=' + selected.id} target="_blank" rel="noreferrer">Abrir en YouTube Music <ExternalLink size={15}/></a></section>}
      {liveQuery === q && liveStatus && <p role="status">{liveStatus}</p>}
      {direct && <a className="btn" href={'https://www.youtube.com/watch?v=' + direct} target="_blank" rel="noreferrer">Abrir enlace en YouTube</a>}
      {loading && !matches.length ? <Loading /> : error && !matches.length ? <Empty text={error}><button className="btn" onClick={() => setRetry(n => n + 1)}>Reintentar</button></Empty> : <>
        {home && hero && <section className="hero waveCatalogHero">
          <img className="heroBG" src={thumbnail(hero)} alt="" />
          <div className="heroBody"><div className="eyebrow"><span className="dot"/> DESTACADO DEL DÍA</div><h1>{hero.title}</h1><button className="heroArtist" onClick={() => search(hero.artist)}>{hero.artist}</button><div className="heroActions"><button className="btn accent" onClick={() => play(hero)}><Play size={18} fill="currentColor"/> Reproducir</button></div></div>
          <img className="art heroCover" src={thumbnail(hero)} alt={'Miniatura de ' + hero.title} />
          <div className="dots">{heroPool.map((v, i) => <button key={v.id} aria-label={'Destacado ' + (i+1)} aria-pressed={hero.id === v.id} onClick={() => setSpot(i)} />)}</div>
        </section>}
        {home && <>{rail('Descubre música', matches.filter(v => v.id !== hero?.id).slice(0, 18))}{artistRail('Artistas populares')}{rail('Últimas publicaciones', [...matches].sort((a,b) => b.date.localeCompare(a.date)).slice(0,18))}</>}
        {explore && <><div className="chips">{artists.map(a => <button key={a} onClick={() => search(a)}>{a}</button>)}</div>{artistRail('Explora artistas')}{rail('Descubre música', matches.slice(0,18))}</>}
        {searching && !q && <>{artistRail('Artistas populares')}{rail('Descubre música', matches.slice(0,18))}</>}
        {(radar || (searching && q && (tab === 'Todo' || tab === 'Canciones'))) && <>
          <div className="line waveCatalogSectionTitle"><h2>{radar ? 'Últimas publicaciones' : 'Canciones'}</h2><small>{matches.length} resultados</small></div>
          {!matches.length && <Empty text="No hay coincidencias en el catálogo parcial. Puedes ampliar la búsqueda con YouTube Data API." />}
          <div className="waveSongRows">{matches.slice(0, limit).map((v,i) => <article className="waveSongRow" key={v.id}>
            <button className="waveRowPlay" aria-label="Reproducir aquí" title={'Reproducir ' + v.title} onClick={() => play(v)}><Play size={17} fill="currentColor"/><span>{i+1}</span></button>
            <button className="waveSongCover" onClick={() => play(v)} aria-label={'Abrir ' + v.title}><img className="art" src={thumbnail(v)} alt={'Miniatura de ' + v.title} loading="lazy"/></button>
            <div className="waveSongText"><button className="one" title={v.title} onClick={() => play(v)}>{v.title}</button><button className="artist" onClick={() => search(v.artist)}>{v.artist}</button></div>
            <small className="waveSongDate">{v.date}</small><a className="icon" aria-label={'Abrir en YouTube Music: ' + v.title} href={'https://music.youtube.com/watch?v=' + v.id} target="_blank" rel="noreferrer"><ExternalLink size={16}/></a>
          </article>)}</div>
          {matches.length > limit && <button className="btn waveMore" onClick={() => setLimit(n => n + 24)}>Mostrar más</button>}
        </>}
        {searching && q && (tab === 'Todo' || tab === 'Artistas') && artistRail('Artistas')}
        {searching && q && tab === 'Álbumes' && <Empty text="El índice de YouTube no proporciona discografías ni portadas de álbum verificadas." />}
        {searching && q && tab === 'Playlists' && <Empty text="No hay listas de reproducción de YouTube indexadas. Tus listas se encuentran en Biblioteca." />}
        {personal && liveQuery === q && nextToken && <button className="btn" disabled={liveBusy || !key.trim()} onClick={() => void searchLive(true)}>Más resultados de YouTube API</button>}
      </>}
      <details className="waveCatalogSettings"><summary>Catálogo y conexiones</summary>
        <p>Catálogo parcial de YouTube. Las imágenes son miniaturas de publicaciones, no portadas de álbum verificadas. El reproductor oficial es visible y puede incluir anuncios o restricciones.</p>
        {personal ? <details><summary>Conectar búsqueda global (YouTube Data API)</summary><p>Clave de tu proyecto de Google Cloud restringida a YouTube Data API v3 y al origen web autorizado. No se guarda ni se incorpora al código. Cada búsqueda consume cuota.</p><input type="password" autoComplete="off" aria-label="Clave de YouTube Data API" value={key} onChange={e => setKey(e.target.value)}/><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud Console</a></details> : <p>{s.available.youtube ? 'Fuente YouTube activada en el servidor.' : 'Fuente YouTube no activada en el servidor.'}</p>}
        {!(q && (personal ? !!key.trim() : s.available.youtube)) && <button className="btn" disabled={!q || liveBusy || (personal ? !key.trim() : !s.available.youtube)} onClick={() => void searchLive()}>Buscar en la API de YouTube</button>}
        <p>Spotify todavía no está conectado a su API.</p>
        <div className="actions">{q && <a className="btn" href={'https://music.youtube.com/search?q=' + encodeURIComponent(q)} target="_blank" rel="noreferrer">Buscar más en YouTube Music</a>}<a className="btn" href={q ? 'https://open.spotify.com/search/' + encodeURIComponent(q) : 'https://open.spotify.com/'} target="_blank" rel="noreferrer">Abrir Spotify</a></div>
      </details>
      <p className="waveCatalogNote">Catálogo parcial · YouTube · Miniaturas de publicaciones</p>
    </section>
  )
}
