import { Router } from 'express'
import { z } from 'zod'
import type { SQL } from './db.ts'
import { saveTracks } from './db.ts'
import { ensure, Failure, tid, uuid } from './auth.ts'
import { defaults, type Track, type Config } from '../src/model.ts'
import { audius, fullSearch, getSet, artistTracks, artistProfile, artistReleases,
  musicbrainz, mbArtistSearch, mbArtistProfile, mbArtistTracks, mbArtistReleases, mbRelease, mbReleaseSearch, resolve } from './providers.ts'
import { settings } from './ops.ts'
import { state } from './library.ts'
import { recommend } from '../src/discover.ts'
import { searchCatalog, type SearchAdapter } from '../src/wave-catalog.ts'
import { loadLyricsRegistry } from './lyrics.ts'
import { norm } from '../src/identity.ts'
import { loadAuthorizedYtdlp } from './authorized-ytdlp.ts'
import { itunes, itunesEnabled, previewEnabled } from './itunes.ts'
import { sharedYtdlp, ytdlpSearchEnabled, youtubeEmbedEnabled } from './ytdlp-search.ts'
const provider = z.enum(['Audius','MusicBrainz','Jamendo','iTunes'])
const auId = z.string().regex(/^[A-Za-z0-9_-]{1,60}$/)
const page = z.coerce.number().int().min(0).max(2000)
const allowed = (t: Track,p: Config) => (!p.clean || t.explicit === false) &&
  !p.blocks.includes(t.id) && !p.blocks.some(b => norm(b) === norm(t.artist))
export function waveApi(q: SQL) {
  const router = Router()
  const lyrics = loadLyricsRegistry()
  const authorized = loadAuthorizedYtdlp()
  // Uso personal y local. Apagado salvo WAVE_YTDLP_SEARCH=1. Ver docs/09-decisiones.md (D-YT).
  const embed = youtubeEmbedEnabled()
  const yt = ytdlpSearchEnabled() || embed ? sharedYtdlp() : null
  // Extracción de audio solo con WAVE_YTDLP_SEARCH=1. En modo reproductor oficial, yt solo busca y empareja.
  const ytAudio = ytdlpSearchEnabled() ? yt : null
  async function prefs(id: string): Promise<Config> {
    const [r] = await q('select prefs from wave.accounts where id=$1',[id])
    ensure(r,'Cuenta desconocida',401)
    return {...defaults,...r.prefs}
  }
  async function source(raw: unknown, rawId: unknown) {
    const name = provider.parse(raw)
    if(name==='Jamendo') {
      ensure(authorized.enabled(),'Fuente desactivada',409)
      return {name,id:z.string().regex(/^\d{1,20}$/).parse(rawId)}
    }
    if(name==='iTunes') {
      ensure(itunesEnabled(),'Fuente desactivada',409)
      return {name,id:z.string().regex(/^\d{1,15}$/).parse(rawId)}
    }
    const id = name === 'Audius' ? auId.parse(rawId) : uuid.parse(rawId)
    const cfg = await settings(q)
    ensure(cfg[name.toLowerCase()],'Fuente desactivada',409)
    return {name,id}
  }
  async function loadTrack(raw: unknown): Promise<Track> {
    const [r] = await q('select data from wave.tracks where id=$1',[tid.parse(raw)])
    ensure(r,'Grabación desconocida',404)
    return r.data
  }
  async function saveAllowed(rows: Track[], p: Config) {
    const tracks = rows.filter(t => allowed(t,p))
    await saveTracks(q,tracks)
    return tracks
  }
  router.get('/capabilities', async (_req,res) => {
    const cfg = await settings(q)
    res.json({version:1,territory:'ES',providers:[
      {name:'Audius',enabled:!!cfg.audius,audio:'candidate',lyrics:false},
      {name:'MusicBrainz',enabled:!!cfg.musicbrainz,audio:'metadata-only',lyrics:false},
      {name:'Jamendo',enabled:authorized.enabled(),audio:'authorized-ytdlp',lyrics:false},
      {name:'YouTube',enabled:!!yt,audio:ytAudio?'ytdlp-personal':embed?'youtube-embed':'disabled',lyrics:false},
      {name:'iTunes',enabled:itunesEnabled(),audio:'preview-30s',lyrics:false},
      {name:'Audiomack',enabled:false,audio:'disabled-unverified',lyrics:false},
      {name:'Archive',enabled:false,audio:'personal-only',lyrics:false},
    ],lyrics:{mode:'authorized-registry',configured:!!process.env.WAVE_AUTHORIZED_LYRICS_FILE},
      catalogValidated:false, nativeTransport:true})
  })
  router.get('/search',async (req,res) => {
    const term = z.string().trim().min(2).max(120).parse(req.query.q)
    const offset = page.parse(req.query.offset || 0)
    const cfg = await settings(q), p = await prefs(res.locals.u.id)
    const adapters: SearchAdapter[] = []
    if (cfg.audius) adapters.push({name:'Audius',async search(term,offset) {
      const [a,b] = await Promise.allSettled([fullSearch(term,offset),audius.search(term,offset)])
      if (a.status === 'rejected' && b.status === 'rejected') throw Error('Audius no responde')
      const data = a.status === 'fulfilled' ? a.value : {tracks:[],artists:[],sets:[]}
      const extra = b.status === 'fulfilled' ? b.value : []
      return {tracks:[...data.tracks,...extra],
        artists:data.artists.map(x=>({...x,source:'Audius' as const})),
        releases:data.sets.map(x=>({...x,source:'Audius' as const})),
        more:[data.tracks,data.artists,data.sets,extra].some(x=>x.length>=24),
        partial:a.status==='rejected'||b.status==='rejected'}
    }})
    if (cfg.musicbrainz) adapters.push({name:'MusicBrainz',async search(term,offset) {
      const [a,b,c] = await Promise.allSettled([musicbrainz.search(term,offset),mbArtistSearch(term,offset),mbReleaseSearch(term,offset)])
      if (a.status === 'rejected' && b.status === 'rejected' && c.status === 'rejected') throw Error('MusicBrainz no responde')
      const tracks = a.status === 'fulfilled' ? a.value : []
      const artists = b.status === 'fulfilled' ? b.value.map((x: {id:string;name:string})=>({...x,source:'MusicBrainz' as const})) : []
      const releases = c.status === 'fulfilled' ? c.value.map((x: {id:string;name:string;artist:string;album:boolean})=>({...x,source:'MusicBrainz' as const})) : []
      return {tracks,artists,releases,more:[tracks,artists,releases].some(x=>x.length>=24),partial:a.status==='rejected'||b.status==='rejected'||c.status==='rejected'}
    }})
    if(authorized.enabled())adapters.push(authorized.adapter)
    if(yt)adapters.push(yt.adapter)
    if(itunesEnabled())adapters.push(itunes.adapter)
    const result = await searchCatalog(adapters,term,offset,p.clean,p.blocks)
    if (adapters.length && result.providers.every(a=>a.status==='error')) throw new Failure(503,'No se pudo consultar el catálogo')
    await saveTracks(q,result.recordings.flatMap(g=>g.alternatives))
    res.json(result)
  })
  router.get('/artists/:source/:id',async (req,res) => {
    const {name,id} = await source(req.params.source,req.params.id)
    const p = await prefs(res.locals.u.id)
    const entry=name==='Jamendo'?authorized.artistTracks(id).find(t=>allowed(t,p)):undefined
    if(name==='Jamendo')ensure(entry,'Artista no disponible',404)
    const profile = name==='iTunes'?await itunes.artist(id):name==='Jamendo'?{id,name:entry!.artist}:name === 'Audius' ? await artistProfile(id) : await mbArtistProfile(id)
    ensure(!p.blocks.some(b=>norm(b)===norm(profile.name)),'Artista bloqueado',404)
    res.json({...profile,source:name,identity:'provider-scoped',related:[],relatedStatus:'not-implemented'})
  })
  router.get('/artists/:source/:id/tracks',async (req,res) => {
    const {name,id} = await source(req.params.source,req.params.id), offset=page.parse(req.query.offset||0)
    const rows = name==='iTunes'?await itunes.artistTracks(id,offset):name==='Jamendo'?authorized.artistTracks(id).slice(offset,offset+24):name === 'Audius' ? await artistTracks(id,offset) : await mbArtistTracks(id,offset)
    const tracks=await saveAllowed(rows,await prefs(res.locals.u.id))
    res.json({tracks,nextOffset:rows.length>=24?offset+24:null,order:name==='Audius'?'date':'provider'})
  })
  router.get('/artists/:source/:id/releases',async (req,res) => {
    const {name,id} = await source(req.params.source,req.params.id), offset=page.parse(req.query.offset||0)
    const rows = name==='iTunes'?await itunes.artistReleases(id,offset):name==='Jamendo'?[]:name==='Audius'?await artistReleases(id,offset):await mbArtistReleases(id,offset)
    const p=await prefs(res.locals.u.id)
    const releases=rows.filter((a:{artist:string})=>!p.blocks.some(b=>norm(b)===norm(a.artist))).map((a:object)=>({...a,source:name}))
    res.json({releases,nextOffset:rows.length>=24?offset+24:null})
  })
  router.get('/releases/:source/:id',async (req,res) => {
    const {name,id} = await source(req.params.source,req.params.id)
    ensure(name!=='Jamendo','Lanzamiento no disponible',404)
    const release = name==='iTunes'?await itunes.release(id):name==='Audius'?await getSet(id):await mbRelease(id)
    res.json({...release,id,source:name,tracks:await saveAllowed(release.tracks,await prefs(res.locals.u.id))})
  })
  router.get('/recordings/:id',async (req,res) => {
    const t=await loadTrack(req.params.id)
    ensure(allowed(t,await prefs(res.locals.u.id)),'Grabación no disponible',404)
    res.json({track:t,availability:t.free&&t.status!=='unavailable'?'candidate':'metadata-only'})
  })
  router.get('/recordings/:id/lyrics',async (req,res) => {
    const t=await loadTrack(req.params.id)
    ensure(allowed(t,await prefs(res.locals.u.id)),'Grabación no disponible',404)
    res.json(lyrics(t))
  })
  router.post('/playback/resolve',async (req,res) => {
    const body=z.object({recordingId:tid,territory:z.literal('ES')}).parse(req.body)
    const t=await loadTrack(body.recordingId), p=await prefs(res.locals.u.id), cfg=await settings(q)
    ensure(allowed(t,p),'Grabación no disponible',404)
    const candidates:Track[]=t.isrc?(await q("select data from wave.tracks where data->>'isrc'=$1 limit 100",[t.isrc])).map(r=>r.data).filter(x=>allowed(x,p)):[]
    const result=await resolve(t,candidates,[...(cfg.audius?[audius]:[]),...(authorized.enabled()?[authorized.playback]:[]),...(ytAudio?[ytAudio.playback]:[]),...(itunesEnabled()?[{name:'iTunes' as const,async resolve(t:Track){
      // Siempre canción completa: 1) YouTube con yt-dlp, 2) grabación equivalente en Audius,
      // 3) la preescucha de 30 s solo si WAVE_ITUNES_PREVIEW=1. Si nada encaja, no hay audio.
      const full=ytAudio?await ytAudio.forTrack(t).catch(()=>[] as string[]):[]
      if(full.length)return full
      if(cfg.audius){
        const words=(x:string)=>norm(x).split(' ').filter(w=>w.length>1)
        const title=words(t.title.replace(/\(.*?\)|\[.*?\]/g,'')),artist=words(t.artist)
        const rows=await audius.search(t.artist+' '+t.title,0).catch(()=>[] as Track[])
        for(const c of rows.filter(c=>c.free&&(!t.seconds||Math.abs(c.seconds-t.seconds)<=4)&&
          (c.version==='variant')===(t.version==='variant')&&
          title.every(w=>norm(c.title).includes(w))&&artist.every(w=>norm(c.artist+' '+c.title).includes(w)))){
          const urls=await audius.resolve(c).catch(()=>[] as string[])
          if(urls.length)return urls
        }
      }
      return previewEnabled()?itunes.playback.resolve(t):[]
    }}]:[])])
    // Sin audio directo, el navegador reproduce el vídeo con el IFrame oficial de YouTube.
    const embeds=embed&&yt&&!result.urls.length?await yt.embedFor(t).catch(()=>[] as string[]):[]
    if(embeds.length)return res.json({status:'playable',source:'YouTube',urls:[],embeds,territory:'ES',territoryVerified:false,fullPlaybackVerified:false})
    res.json({...result,territory:'ES',territoryVerified:false,fullPlaybackVerified:false})
  })
  router.get('/discover',async (_req,res) => {
    const cfg=await settings(q), s=await state(q,res.locals.u)
    const hot=cfg.audius?await audius.trending(0).catch(()=>[]):[]
    const tracks=await saveAllowed(recommend([...new Map([...s.tracks,...hot].map(t=>[t.id,t])).values()],s).slice(0,30),s.prefs)
    const releases=tracks.filter(t=>t.date&&Number.isFinite(Date.parse(t.date))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12)
    res.json({recommendations:tracks,recentFromRecommendations:releases,algorithm:'local-rules'})
  })
  return router
}
