import { useEffect, useRef, useState } from 'react'
import { Play, Search, X, ExternalLink, ArrowLeft, UserRound } from 'lucide-react'
import { loadIndex, selectVideos, variant, videoId, isVideo, artistLabel, songLabel, rankMusic, type Video } from './youtube.ts'
import { useWave } from './context.ts'
import { api, personal, go } from './client.ts'
import { norm } from './identity.ts'
import channels from '../scripts/channels.json'
import { Loading, Empty } from './ui.tsx'
import { OpenCatalog } from './OpenCatalog.tsx'
import { PlayableCatalog } from './PlayableCatalog.tsx'
import { findCatalogAudio } from './catalogAudio.ts'
import { Rows } from './Music.tsx'
import { audioResults } from './unified.ts'
import { useDevice } from './device.ts'
import type { Track } from './model.ts'

// Channel publications are candidates, not verified recordings or album artwork.
export function musicCandidates(items: Video[], query: string, versions = false) {
  const rows = query.trim() ? selectVideos(items, query) : [...items].sort((a, b) => b.date.localeCompare(a.date))
  const seen = new Set<string>()
  return rows.filter(v => {
    if (!v.channelId || seen.has(v.id)) return false
    if (!versions && variant(v)) return false
    if (/\b(teaser|trailer|entrevista|behind the scenes|making of|vlog|shorts|ya disponible)\b/i.test(v.title)) return false
    if (!v.music && !/\s[-–—]\s|\b(official audio|audio oficial|video oficial|official video|visualizer|lyric video)\b/i.test(v.title)) return false
    seen.add(v.id)
    return true
  })
}

const artistSeeds = new Map<string,Video[]>()
let sessionApiKey = ''
let sessionSearchAccess = ''
const searchGateway = (()=>{try{const u=new URL(import.meta.env.VITE_WAVE_SEARCH_URL||'');return u.protocol==='https:' && u.pathname==='/api/search' && !u.username && !u.password && !u.search && !u.hash?u.toString():''}catch{return ''}})()
export function CatalogReview({ view = 'search', artistId = '', artistHint = '' }: { view?: string; artistId?: string; artistHint?: string }) {
  const { query, search, s, p } = useWave()
  const device=useDevice()
  const [native,setNative]=useState<{query:string;tracks:Track[];loading:boolean}>({query:'',tracks:[],loading:false})
  const [rows, setRows] = useState<Video[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [versions, setVersions] = useState(false)
  const [limit, setLimit] = useState(24)
  const [key, setKey] = useState(sessionApiKey)
  const [access,setAccess]=useState(sessionSearchAccess)
  const [accessDraft,setAccessDraft]=useState('')
  const gatewayReady=!!searchGateway&&!!access.trim()
  const globalReady=personal?gatewayReady||!!key.trim():s.available.youtube
  const [liveRows, setLiveRows] = useState<Video[]>([])
  const [liveStatus, setLiveStatus] = useState('')
  const [liveBusy, setLiveBusy] = useState(false)
  const [liveQuery, setLiveQuery] = useState('')
  const liveRequest = useRef(0)
  const [nextToken, setNextToken] = useState('')
  const [historyToken, setHistoryToken] = useState('')
  const [historyPlaylist, setHistoryPlaylist] = useState('')
  const [historyQuery, setHistoryQuery] = useState('')
  const [historyRows, setHistoryRows] = useState<Video[]>([])
  const [historyStatus, setHistoryStatus] = useState('')
  const [historyBusy, setHistoryBusy] = useState(false)
  const [selected, setSelected] = useState<Video>()
  const [profile,setProfile]=useState<{id:string;rows:Video[];next:string;loading:boolean;error:boolean}>({id:'',rows:[],next:'',loading:false,error:false})
  const [playerReady,setPlayerReady]=useState(false)
  const [playbackError,setPlaybackError]=useState('')
  const home = view === 'home', explore = view === 'explore', radar = view === 'radar'
  const artistPage = view === 'artist'
  const searching = !home && !explore && !radar && !artistPage
  const ownRows = artistPage ? rows.filter(v => v.channelId === artistId) : []
  const seed = artistPage ? artistSeeds.get(artistId) || [] : []
  const artistName = artistLabel(Object.entries(channels).find(([,id]) => id === artistId)?.[0] || ownRows[0]?.artist || seed[0]?.artist || artistHint || '')
  const q = artistPage ? artistName : searching ? query.trim() : ''
  const knownChannel = Object.entries(channels).find(([name,id]) => artistPage ? id === artistId : norm(name) === norm(q))
  const [sort, setSort] = useState('recent')
  const [artistLimit, setArtistLimit] = useState(10)
  const openArtist = (v: Video) => {
    if (/^UC[\w-]{22}$/.test(v.channelId) && (!personal || rows.some(x => x.channelId === v.channelId) || Object.values(channels).includes(v.channelId))) {
      if(!personal){artistSeeds.set(v.channelId,[...new Map([v,...liveRows.filter(x=>x.channelId===v.channelId),...rows.filter(x=>x.channelId===v.channelId)].map(x=>[x.id,x])).values()]);if(artistSeeds.size>30)artistSeeds.delete(artistSeeds.keys().next().value!)}
      go('music-artist/' + v.channelId + (!personal ? '/'+encodeURIComponent(v.artist) : ''))
    } else search(artistLabel(v.artist))
  }
  useEffect(() => { setArtistLimit(10); setSort('recent'); setSelected(undefined) }, [artistId])
  const [tab, setTab] = useState('Todo')
  const [spot, setSpot] = useState(0)
  const playerRef = useRef<HTMLElement>(null)
  useEffect(() => { setTab('Todo') }, [q])
  useEffect(()=>{
    if(personal||!searching||q.length<2||!s.available.audius)return
    let active=true
    setNative({query:q,tracks:[],loading:true})
    const timer=window.setTimeout(()=>{api<{tracks:Track[]}>('catalog?'+new URLSearchParams({q,source:'Audius',full:'1'})).then(r=>{if(active)setNative({query:q,tracks:r.tracks||[],loading:false})}).catch(()=>{if(active)setNative({query:q,tracks:[],loading:false})})},1000)
    return()=>{active=false;window.clearTimeout(timer)}
  },[q,searching,s.available.audius])
  useEffect(()=>{if(!personal&&p.playing)setSelected(undefined)},[p.playing])
  useEffect(() => {
    if(!selected)return
    playerRef.current?.scrollIntoView({block:'nearest'})
    if(personal)return
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting&&e.intersectionRatio>=0.5)&&document.visibilityState==='visible'){setPlayerReady(true);observer.disconnect()}},{threshold:0.5})
    const target=playerRef.current?.querySelector('.wavePlayerViewport')
    if(target)observer.observe(target)
    return()=>observer.disconnect()
  },[selected])
  useEffect(()=>{
    if(personal||!artistPage||!/^UC[\w-]{22}$/.test(artistId)||!artistName)return
    let active=true
    setProfile({id:artistId,rows:[],next:'',loading:true,error:false})
    api<{videos:Video[];nextPageToken?:string}>('catalog?'+new URLSearchParams({source:'YouTube',q:artistHint||artistName,channelId:artistId})).then(r=>{if(active)setProfile({id:artistId,rows:(r.videos||[]).filter(v=>v.channelId===artistId),next:r.nextPageToken||'',loading:false,error:false})}).catch(()=>{if(active)setProfile({id:artistId,rows:[],next:'',loading:false,error:true})})
    return()=>{active=false}
  },[artistPage,artistId,artistName,artistHint,retry])
  async function moreArtist(){
    if(profile.id!==artistId||!profile.next||profile.loading)return
    const current=artistId
    setProfile(p=>({...p,loading:true,error:false}))
    try{const r=await api<{videos:Video[];nextPageToken?:string}>('catalog?'+new URLSearchParams({source:'YouTube',q:artistHint||artistName,channelId:current,pageToken:profile.next}));setProfile(p=>p.id===current?{id:current,rows:[...new Map([...p.rows,...(r.videos||[]).filter(v=>v.channelId===current)].map(v=>[v.id,v])).values()],next:r.nextPageToken||'',loading:false,error:false}:p)}catch{setProfile(p=>p.id===current?{...p,loading:false,error:true}:p)}
  }
  async function searchLive(more = false) {
    if (!q || (liveBusy && (personal || more)) || !globalReady) return
    const request = ++liveRequest.current
    setLiveBusy(true)
    if (!more) { setLiveRows([]); setNextToken('') }
    setLiveQuery(q)
    setLiveStatus('')
    try {
      if (personal && gatewayReady) {
        const url=new URL(searchGateway)
        url.search=new URLSearchParams({q,...(more&&liveQuery===q&&nextToken?{pageToken:nextToken}:{})}).toString()
        const response=await fetch(url,{headers:{Authorization:'Bearer '+access.trim()},credentials:'omit',signal:AbortSignal.timeout(25000)})
        if(!response.ok)throw Error('Búsqueda global: '+response.status)
        const result=await response.json()
        if (request !== liveRequest.current) return
        if(!Array.isArray(result.videos))throw Error('Respuesta inválida')
        const found:Video[]=result.videos.filter((v:any)=>isVideo(v.id)&&v.embeddable===true&&v.music===true&&/^UC[\w-]{22}$/.test(v.channelId)&&[v.title,v.artist,v.channel,v.date].every(x=>typeof x==='string'))
        setLiveRows(prev=>more?[...new Map([...prev,...found].map(v=>[v.id,v])).values()]:found)
        setNextToken(typeof result.nextPageToken==='string'?result.nextPageToken:'')
      } else if (personal) {
        const params = new URLSearchParams({ part: 'snippet', type: 'video', videoCategoryId: '10', regionCode: 'ES', maxResults: '50', videoEmbeddable: 'true', q, key: key.trim(), ...(more && liveQuery === q && nextToken ? { pageToken: nextToken } : {}) })
        const response = await fetch('https://www.googleapis.com/youtube/v3/search?' + params, { signal: AbortSignal.timeout(15000), credentials: 'omit' })
        if (!response.ok) throw Error('YouTube API: ' + response.status)
        const data = await response.json()
        if (request !== liveRequest.current) return
        const found: Video[] = (data.items || []).filter((x: any) => /^[a-zA-Z0-9_-]{11}$/.test(x.id?.videoId) && /^UC[\w-]{22}$/.test(x.snippet?.channelId)).map((x: any) => ({ id: x.id.videoId, title: x.snippet.title, channel: x.snippet.channelTitle, artist: x.snippet.channelTitle, channelId: x.snippet.channelId, date: x.snippet.publishedAt.slice(0, 10) }))
        setLiveRows(prev => more ? [...new Map([...prev, ...found].map(v => [v.id, v])).values()] : found)
        setNextToken(typeof data.nextPageToken === 'string' ? data.nextPageToken : '')
      } else {
        const result = await api<{ videos: Video[]; nextPageToken?: string }>('catalog?' + new URLSearchParams({ source: 'YouTube', q, ...(more && liveQuery === q && nextToken ? {pageToken: nextToken} : {}) }))
        if (request !== liveRequest.current) return
        setLiveRows(prev => more ? [...new Map([...prev, ...result.videos].map(v => [v.id,v])).values()] : result.videos)
        setNextToken(result.nextPageToken || '')
      }
      setLiveStatus(personal ? 'Consulta completada. Los resultados son publicaciones musicales, no grabaciones verificadas.' : '')
    } catch (e) {
      if (request === liveRequest.current) setLiveStatus(personal ? 'No se pudo consultar la API de YouTube. Comprueba el acceso, la conexión o la cuota.' : 'No se pudo completar la búsqueda. Inténtalo de nuevo.')
    } finally { if (request === liveRequest.current) setLiveBusy(false) }
  }
  // The account edition searches automatically after typing pauses. Keep the
  // personal review's explicit search so anonymous requests cannot spend quota.
  useEffect(() => {
    if (personal) return
    liveRequest.current++
    setLiveBusy(false)
    setLiveRows([])
    setLiveQuery('')
    setNextToken('')
    setLiveStatus('')
    if (!searching || !globalReady || q.length < 2) return
    const timer = window.setTimeout(() => { void searchLive() }, 1000)
    return () => { window.clearTimeout(timer); liveRequest.current++ }
  }, [q, searching, globalReady])
  async function searchHistory(more = false) {
    if (!personal || !knownChannel || !key.trim() || historyBusy) return
    const [artist, channelId] = knownChannel
    const get = async (endpoint: string, params: Record<string, string>) => {
      const response = await fetch('https://www.googleapis.com/youtube/v3/' + endpoint + '?' + new URLSearchParams({ ...params, key: key.trim() }), { credentials: 'omit', signal: AbortSignal.timeout(15000) })
      if (!response.ok) throw Error('YouTube API: ' + response.status)
      return response.json()
    }
    setHistoryBusy(true)
    setHistoryQuery(q)
    setHistoryStatus('')
    if (!more) { setHistoryRows([]); setHistoryToken(''); setHistoryPlaylist('') }
    try {
      const playlist = more && historyQuery === q ? historyPlaylist : (await get('channels', {part: 'contentDetails', id: channelId})).items?.[0]?.contentDetails?.relatedPlaylists?.uploads
      if (!playlist) throw Error('Canal sin lista de publicaciones')
      const page = await get('playlistItems', {part: 'contentDetails', playlistId: playlist, maxResults: '50', ...(more && historyToken ? {pageToken: historyToken} : {})})
      const ids = [...new Set<string>((page.items || []).map((x: any) => x.contentDetails?.videoId).filter(isVideo))]
      const data = ids.length ? await get('videos', {part: 'snippet,status', id: ids.join(',')}) : {items: []}
      const found: Video[] = (data.items || []).filter((x: any) => isVideo(x.id) && x.snippet?.channelId === channelId && x.snippet.categoryId === '10' && x.status?.privacyStatus === 'public').map((x: any) => ({id: x.id, title: x.snippet.title, artist, channel: x.snippet.channelTitle, channelId, date: x.snippet.publishedAt.slice(0,10), music: true, embeddable: x.status.embeddable === true}))
      setHistoryRows(prev => more ? [...new Map([...prev, ...found].map(v => [v.id,v])).values()] : found)
      setHistoryPlaylist(playlist)
      setHistoryToken(typeof page.nextPageToken === 'string' ? page.nextPageToken : '')
      setHistoryStatus(page.nextPageToken ? 'Histórico parcial del canal. Puedes cargar publicaciones más antiguas.' : 'Se ha llegado al final de las publicaciones accesibles del canal; no equivale a toda su discografía.')
    } catch { setHistoryStatus('No se pudo consultar el histórico. Revisa la clave, permisos y cuota.') }
    finally { setHistoryBusy(false) }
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
  const indexed = artistPage ? musicCandidates(ownRows, '', versions) : musicCandidates(rows, q, versions)
  const candidates = [...new Map([...(historyQuery === q ? musicCandidates(historyRows, q, versions) : []), ...(liveQuery === q ? liveRows.filter(v => versions || !variant(v)) : []), ...indexed,...(!personal&&artistPage?[...seed,...(profile.id===artistId?profile.rows:[])]:[])].map(v => [v.id, v])).values()]
  const matches=personal?candidates:rankMusic(candidates,artistPage?'':q,versions)
  const artistTracks = artistPage ? matches.filter(v => v.channelId === artistId).sort((a,b) => sort === 'oldest' ? a.date.localeCompare(b.date) : sort === 'title' ? a.title.localeCompare(b.title, 'es') : b.date.localeCompare(a.date)) : []
  const artistLead = artistTracks.slice().sort((a,b) => b.date.localeCompare(a.date))[0]
  const artists = [...new Set(musicCandidates(rows, '').map(v => v.artist))].sort((a, b) => a.localeCompare(b))
  const direct = videoId(q)
  const thumbnail = (v: Video) => 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'
  const play = (v: Video) => {
    if (v.embeddable === false) { setPlaybackError('Esta publicación no permite reproducción dentro de WAVE.'); return }
    setPlaybackError('')
    if(!personal&&(p.playing||p.busy))p.stop()
    if(selected?.id!==v.id)setPlayerReady(false)
    setSelected(v)
  }
  const artistCards = [...new Map((q ? [...matches].reverse() : musicCandidates(rows, '').reverse()).map(v => [personal?v.artist:norm(artistLabel(v.artist)), v])).values()].reverse()
  const exactArtistCards=personal?[]:artistCards.filter(v=>norm(artistLabel(v.artist))===norm(artistLabel(q)))
  const nativeMatches=personal||native.query!==q||!searching?[]:audioResults(native.tracks,q,versions).filter(t=>{
    const a=norm(t.artist),title=norm(t.title),key=norm(artistLabel(q)),words=key.split(' '),combined=(a+' '+title).split(' ')
    return (device.explicit||!t.explicit)&&!s.prefs.blocks.includes(t.id)&&!s.prefs.blocks.includes(t.artist)&&(exactArtistCards.length?a===key:a===key||title===key||(combined.length===words.length&&words.every(w=>combined.includes(w))))
  })
  const displayArtist=(v:Video)=>personal?v.artist:artistLabel(v.artist)
  const displayTitle=(v:Video)=>personal?v.title:songLabel(v)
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
      <button className="one" title={v.title} onClick={() => play(v)}>{displayTitle(v)}</button>
      <button className="artist" onClick={() => openArtist(v)}>{displayArtist(v)}</button>
    </article>
  )
  const rail = (name: string, videos: Video[]) => videos.length > 0 && (
    <section className="railWrap waveCatalogRail" aria-label={name}>
      <div className="line"><h2>{name}</h2><button className="subtle" onClick={() => search('')}>Ver todo</button></div>
      <div className="rail">{videos.map(card)}</div>
    </section>
  )
  const artistRail = (name: string, cards=artistCards) => cards.length > 0 && (
    <section className="railWrap waveCatalogArtists" aria-label={name}>
      <div className="line"><h2>{name}</h2></div>
      <div className="rail">{cards.slice(0, 18).map(v => (
        <article className="card" key={v.artist}>
          <button className="waveArtistArt" aria-label={'Ver artista ' + displayArtist(v)} onClick={() => openArtist(v)}>{v.artistImage ? <img className="art" src={v.artistImage} alt="" loading="lazy" /> : <span className="art noArt"><UserRound /></span>}</button>
          <button className="one" onClick={() => openArtist(v)}>{displayArtist(v)}</button><small>Artista · YouTube</small>
        </article>
      ))}</div>
    </section>
  )
  return (
    <section className="waveCatalog">
      {!home && !artistPage && <h1>{title}</h1>}
      {searching && <>
        <label className="mobileSearch waveCatalogSearch"><Search size={20} /><input type="search" aria-label="Buscar en WAVE" placeholder="Canciones, artistas, álbumes…" value={query} onChange={e => search(e.target.value)} /></label>
        <div className="chips searchFilters">
          <button className={versions ? 'picked' : ''} aria-pressed={versions} onClick={() => setVersions(!versions)}>Incluir versiones y remixes</button>
          {personal && q && globalReady && <button className="picked" disabled={liveBusy} onClick={() => void searchLive()}>{liveBusy ? 'Consultando YouTube…' : 'Buscar en la API de YouTube'}</button>}
        </div>
        {!!q && <div className="tabs" aria-label="Tipo de resultado">{(personal?['Todo', 'Canciones', 'Artistas', 'Álbumes', 'Playlists']:['Todo','Canciones','Artistas']).map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>}
      </>}
      {artistPage && <>
        <button className="waveArtistBack" onClick={() => search(artistName)}><ArrowLeft size={18}/> Volver a buscar</button>
        <header className="waveArtistHero">
          {artistLead?.artistImage ? <img className="waveArtistPortrait" src={artistLead.artistImage} alt={artistName}/> : <div className="waveArtistPortrait waveArtistPlaceholder"><UserRound size={72}/></div>}
          <div className="waveArtistIdentity"><span className="eyebrow">ARTISTA · YOUTUBE</span><h1>{artistName || 'Artista'}</h1><p>{artistTracks.length} canciones disponibles{!personal&&profile.next?' · sigue explorando':''}</p>{artistLead && <small>Última publicación: {artistLead.date}</small>}</div>
        </header>
        <div className="waveArtistActions">{artistLead && <button className="btn accent" onClick={() => play(artistLead)}><Play size={20} fill="currentColor"/> Reproducir</button>}{/^UC[\w-]{22}$/.test(artistId) && <a className="btn outline" href={'https://www.youtube.com/channel/' + artistId} target="_blank" rel="noreferrer">Canal en YouTube <ExternalLink size={15}/></a>}<button className={versions ? 'btn accent' : 'btn'} aria-pressed={versions} onClick={() => setVersions(!versions)}>Versiones y remixes</button></div>
      </>}
      {home && <div className="chips"><button className="picked" onClick={() => setVersions(false)}>Todo</button><button onClick={() => search('')}>Música</button><button className={versions ? 'picked' : ''} onClick={() => setVersions(!versions)}>Remixes</button></div>}
      {selected && isVideo(selected.id) && <section ref={playerRef} className="waveCatalogPlayer stack" aria-label="Reproductor de YouTube"><div className="line"><div><h3>{displayTitle(selected)}</h3><small>{displayArtist(selected)} · YouTube</small></div><button className="icon" aria-label="Cerrar reproductor" onClick={() => setSelected(undefined)}><X /></button></div><div className="wavePlayerViewport">{(personal||playerReady)&&<iframe key={selected.id} title={'Reproductor oficial de ' + selected.title} src={'https://www.youtube-nocookie.com/embed/' + selected.id + (personal?'':'?autoplay=1&playsinline=1')} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}{!personal&&!playerReady&&<button className="btn accent" onClick={()=>setPlayerReady(true)}>Reproducir aquí</button>}</div><a className="btn" href={'https://music.youtube.com/watch?v=' + selected.id} target="_blank" rel="noreferrer">Abrir en YouTube Music <ExternalLink size={15}/></a></section>}
      {playbackError && <p role="status">{playbackError}</p>}
      {!personal && searching && liveBusy && <p role="status">Buscando música…</p>}
      {liveQuery === q && liveStatus && <p role="status">{liveStatus}{!personal && <button className="btn" disabled={liveBusy} onClick={() => void searchLive()}>Reintentar</button>}</p>}
      {historyQuery === q && historyStatus && <p role="status">{historyStatus}</p>}
      {searching && q && personal && searchGateway && !gatewayReady && <form className="actions" onSubmit={e=>{e.preventDefault();if(accessDraft.trim()){sessionSearchAccess=accessDraft.trim();setAccess(sessionSearchAccess);setAccessDraft('')}}}><label>Acceso familiar a búsqueda global <input type="password" autoComplete="off" aria-label="Código de búsqueda global" value={accessDraft} onChange={e=>setAccessDraft(e.target.value)}/></label><button className="btn" type="submit" disabled={!accessDraft.trim()}>Activar búsqueda</button></form>}
      {searching && q && <div className="actions">{personal && knownChannel && !!key.trim() && <button className="btn" disabled={historyBusy} onClick={() => void searchHistory()}>{historyBusy ? 'Consultando histórico…' : 'Cargar histórico del artista'}</button>}</div>}
      {searching && personal && <div className="actions"><a className="btn" href={q?'#audio/'+encodeURIComponent(q):'#audio'}>Música con audio disponible en WAVE</a></div>}
      {personal && searching && q && (tab==='Todo'||tab==='Canciones') && <PlayableCatalog key={q} query={q} versions={versions}/>}
      {personal && searching && q && tab !== 'Playlists' && <OpenCatalog key={q+'|'+tab} query={q} tab={tab} findAudio={entry => findCatalogAudio(entry,rows)?.id} playAudio={id => {const v=rows.find(item=>item.id===id); if(v) play(v)}} playLinked={play}/>}
      {direct && <button className="btn" onClick={()=>play(rows.find(v=>v.id===direct)||{id:direct,title:'Publicación de YouTube',artist:'YouTube',channel:'YouTube',channelId:'',date:''})}>Reproducir enlace en WAVE</button>}
      {loading && !matches.length && !nativeMatches.length ? <Loading /> : error && !matches.length && !nativeMatches.length ? <Empty text={error}><button className="btn" onClick={() => setRetry(n => n + 1)}>Reintentar</button></Empty> : <>
        {home && hero && <section className="hero waveCatalogHero">
          <img className="heroBG" src={thumbnail(hero)} alt="" />
          <div className="heroBody"><div className="eyebrow"><span className="dot"/> DESTACADO DEL DÍA</div><h1>{hero.title}</h1><button className="heroArtist" onClick={() => openArtist(hero)}>{hero.artist}</button><div className="heroActions"><button className="btn accent" onClick={() => play(hero)}><Play size={18} fill="currentColor"/> Reproducir</button></div></div>
          <img className="art heroCover" src={thumbnail(hero)} alt={'Miniatura de ' + hero.title} />
          <div className="dots">{heroPool.map((v, i) => <button key={v.id} aria-label={'Destacado ' + (i+1)} aria-pressed={hero.id === v.id} onClick={() => setSpot(i)} />)}</div>
        </section>}
        {home && <>{rail('Descubre música', matches.filter(v => v.id !== hero?.id).slice(0, 18))}{artistRail('Artistas populares')}{rail('Últimas publicaciones', [...matches].sort((a,b) => b.date.localeCompare(a.date)).slice(0,18))}</>}
        {explore && <><div className="chips">{artists.map(a => <button key={a} onClick={() => { const v = rows.find(v => v.artist === a); if (v) openArtist(v); else search(a) }}>{a}</button>)}</div>{artistRail('Explora artistas')}{rail('Descubre música', matches.slice(0,18))}</>}
        {searching && !q && <>{artistRail('Artistas populares')}{rail('Descubre música', matches.slice(0,18))}</>}
        {artistPage && <>
          {artistLead && <section className="waveArtistLatest"><div><h2>Último lanzamiento publicado</h2><p>{artistLead.title}</p><small>{artistLead.date}</small><button className="btn" onClick={() => play(artistLead)}><Play size={16}/> Escuchar</button></div><img className="art" src={thumbnail(artistLead)} alt={'Miniatura de ' + artistLead.title}/></section>}
          <div className="line waveCatalogSectionTitle"><h2>Canciones</h2><label className="waveArtistSort"><span>Ordenar</span><select aria-label="Ordenar canciones del artista" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Más recientes</option><option value="oldest">Más antiguas</option><option value="title">Título A–Z</option></select></label></div>
          {!artistTracks.length && !profile.loading && <Empty text="No se han encontrado canciones reproducibles de este artista."/>}{!personal&&profile.id===artistId&&profile.loading&&<p role="status">Cargando canciones del artista…</p>}{!personal&&profile.id===artistId&&profile.error&&<button className="btn" onClick={()=>setRetry(n=>n+1)}>Reintentar</button>}
          <div className="waveSongRows">{artistTracks.slice(0,artistLimit).map((v,i) => <article className="waveSongRow" key={v.id}><button className="waveRowPlay" aria-label="Reproducir aquí" onClick={() => play(v)}><Play size={17} fill="currentColor"/><span>{i+1}</span></button><button className="waveSongCover" onClick={() => play(v)} aria-label={'Abrir ' + v.title}><img className="art" src={thumbnail(v)} alt="" loading="lazy"/></button><div className="waveSongText"><button className="one" title={v.title} onClick={() => play(v)}>{displayTitle(v)}</button><small>{v.date} · YouTube</small></div><small className="waveSongDate">{v.date}</small><a className="icon" aria-label={'Abrir en YouTube Music: ' + v.title} href={'https://music.youtube.com/watch?v=' + v.id} target="_blank" rel="noreferrer"><ExternalLink size={16}/></a></article>)}</div>
          {artistLimit < artistTracks.length && <button className="btn waveMore" onClick={() => setArtistLimit(n => n+30)}>Ver más canciones</button>}{!personal&&profile.id===artistId&&profile.next&&<button className="btn" disabled={profile.loading} onClick={()=>void moreArtist()}>Cargar más canciones</button>}
          {artistTracks.length > 0 && <section className="railWrap waveCatalogRail"><div className="line"><h2>Publicaciones del artista</h2></div><div className="rail">{artistTracks.slice(0,18).map(card)}</div></section>}
          <section className="waveArtistAbout"><h2>Acerca del artista</h2><p>{artistLead?.artistDescription || 'Consulta el canal de YouTube para conocer al artista. WAVE muestra las publicaciones musicales disponibles de este canal.'}</p><small>La discografía por álbumes y los oyentes mensuales no están disponibles en este catálogo.</small></section>
        </>}
        {!personal&&searching&&q&&tab==='Todo'&&artistRail('Artista',exactArtistCards)}
        {(radar || (searching && q && (tab === 'Todo' || tab === 'Canciones'))) && <>
          <div className="line waveCatalogSectionTitle"><h2>{radar ? 'Últimas publicaciones' : 'Canciones'}</h2><small>{matches.length+nativeMatches.length} resultados</small></div>
          {!matches.length && !nativeMatches.length && !liveBusy && !(native.query===q&&native.loading) && <Empty text="No hay coincidencias reproducibles para esta búsqueda." />}
          {nativeMatches.length>0&&<Rows tracks={nativeMatches} small/>}
          <div className="waveSongRows">{matches.slice(0, limit).map((v,i) => <article className="waveSongRow" key={v.id}>
            <button className="waveRowPlay" aria-label="Reproducir aquí" title={'Reproducir ' + v.title} onClick={() => play(v)}><Play size={17} fill="currentColor"/><span>{i+1}</span></button>
            <button className="waveSongCover" onClick={() => play(v)} aria-label={'Abrir ' + v.title}><img className="art" src={thumbnail(v)} alt={'Miniatura de ' + v.title} loading="lazy"/></button>
            <div className="waveSongText"><button className="one" title={v.title} onClick={() => play(v)}>{displayTitle(v)}</button><button className="artist" onClick={() => openArtist(v)}>{displayArtist(v)}</button></div>
            <small className="waveSongDate">{v.date}</small><a className="icon" aria-label={'Abrir en YouTube Music: ' + v.title} href={'https://music.youtube.com/watch?v=' + v.id} target="_blank" rel="noreferrer"><ExternalLink size={16}/></a>
          </article>)}</div>
          {matches.length > limit && <button className="btn waveMore" onClick={() => setLimit(n => n + 24)}>Mostrar más</button>}
        </>}
        {searching && q && (tab === 'Artistas' || (tab === 'Todo' && !exactArtistCards.length)) && artistRail('Artistas')}
        
        {searching && q && tab === 'Playlists' && <Empty text="No hay listas de reproducción de YouTube indexadas. Tus listas se encuentran en Biblioteca." />}
        {personal && historyQuery === q && historyToken && <button className="btn" disabled={historyBusy || !key.trim()} onClick={() => void searchHistory(true)}>Cargar publicaciones más antiguas</button>}
        {liveQuery === q && nextToken && <button className="btn" disabled={liveBusy || !globalReady} onClick={() => void searchLive(true)} >{personal ? 'Más resultados de YouTube API' : 'Más resultados'}</button>}
      </>}
      {personal&&<details className="waveCatalogSettings"><summary>Catálogo y conexiones</summary>
        <p>YouTube aporta publicaciones musicales; MusicBrainz aporta fichas y portadas de Cover Art Archive. Cada fuente tiene su propia cobertura. El reproductor oficial es visible y puede incluir anuncios o restricciones.</p>
        {personal&&searchGateway&&<p>{gatewayReady?'Acceso familiar configurado; pulsa Buscar en la API de YouTube para consultar.':'Introduce el código de acceso familiar para habilitar búsqueda mundial.'}</p>}
        {personal ? <details><summary>Conectar búsqueda global (YouTube Data API)</summary><p>Clave de tu proyecto de Google Cloud restringida a YouTube Data API v3 y al origen web autorizado. Se mantiene únicamente en memoria hasta cerrar o recargar WAVE; no se guarda en el código. Cada búsqueda consume cuota.</p><input type="password" autoComplete="off" aria-label="Clave de YouTube Data API" value={key} onChange={e => { sessionApiKey = e.target.value; setKey(e.target.value) }}/><a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud Console</a></details> : <p>{s.available.youtube ? 'Fuente YouTube activada en el servidor.' : 'Fuente YouTube no activada en el servidor.'}</p>}
        {personal && !(q && globalReady) && <button className="btn" disabled={!q || liveBusy || !globalReady} onClick={() => void searchLive()}>Buscar en la API de YouTube</button>}
        <p>Las credenciales de Spotify han superado el diagnóstico de acceso. Su catálogo no está integrado en WAVE; la búsqueda en Spotify abre su servicio oficial.</p>
        <div className="actions">{q && <a className="btn" href={'https://music.youtube.com/search?q=' + encodeURIComponent(q)} target="_blank" rel="noreferrer">Buscar más en YouTube Music</a>}<a className="btn" href={q ? 'https://open.spotify.com/search/' + encodeURIComponent(q) : 'https://open.spotify.com/'} target="_blank" rel="noreferrer">Abrir Spotify</a></div>
      </details>}
      {personal&&<p className="waveCatalogNote">Catálogo musical · MusicBrainz y YouTube · Disponibilidad de audio variable</p>}
    </section>
  )
}
