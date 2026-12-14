import { archive, commercial, releases, openRelease } from './catalog.ts'
import { jamendo, searchOpenMusic } from './openmusic.ts'
import { createAudius, resolve } from './audius.ts'
import { defaults, type Track, type List } from './model.ts'
import { searchCatalog } from './wave-catalog.ts'
import { norm } from './identity.ts'
import { recommend } from './discover.ts'
import type { Data } from './context.ts'
const { audius, fullSearch, getSet, artistTracks, artistProfile, artistReleases } = createAudius(
  (ns, id) => ns + '-' + id,
  () => ({}),
)
const store = 'wave.personal.1'
type Library = Data & { versions: Record<string, List[]> }
function read(): Library {
  const raw = localStorage.getItem(store)
  const s: Library = raw
    ? JSON.parse(raw)
    : {
        me: { id: 'local', name: 'Mi perfil', email: '', role: 'dj', code: '' },
        prefs: structuredClone(defaults),
        follows: [],
        likes: [],
        lists: [],
        tracks: [],
        plays: [],
        versions: {},
        rooms: [],
        friends: [],
        sent: [],
        invites: [],
        circles: [],
        inbox: [],
        outbox: [],
        rev: 0,
        available: { audius: true, musicbrainz: false, youtube: false },
      }
  s.lists = s.lists.filter((l) => !l.expires || Date.parse(l.expires) > Date.now())
  return s
}
const seen = new Map<string, Track>()
function remember<T extends { tracks: Track[] }>(result: T) {
  for (const t of result.tracks) seen.set(t.id, t)
  return result
}
export async function local(path: string, d?: any): Promise<any> {
  const s = read(),
    [route, query] = path.split('?'),
    [op, id] = route.split('/'),
    params = new URLSearchParams(query)
  const find = (k: string) => seen.get(k) || s.tracks.find((t) => t.id === k)
  function retain(k: string) {
    const t = find(k)
    if (!t) throw Error('Vuelve a buscar la canción')
    if (!s.tracks.some((x) => x.id === k)) s.tracks.unshift(t)
    return t
  }
  if (op === 'v1') {
    const [, entity, provider, ref, action] = route.split('/')
    const offset = Number(params.get('offset') || 0)
    if (!Number.isInteger(offset) || offset < 0 || offset > 2000) throw Error('Página no válida')
    const allowed=(t:Track)=>(!s.prefs.clean || t.explicit===false) &&
      !s.prefs.blocks.includes(t.id) && !s.prefs.blocks.some(b=>norm(b)===norm(t.artist))
    if(entity==='capabilities') return {version:1,territory:'ES',catalogValidated:false,providers:[
      {name:'Audius',enabled:true,audio:'candidate'},{name:'Archive',enabled:true,audio:'candidate'},
      {name:'Jamendo',enabled:true,audio:'candidate',catalog:'Openverse CC BY/CC0'},{name:'Audiomack',enabled:false,audio:'disabled-unverified'},{name:'MusicBrainz',enabled:false,audio:'metadata-only'}],
      lyrics:{mode:'authorized-registry',configured:false},nativeTransport:true}
    if (entity === 'search') {
      const term = (params.get('q') || '').trim()
      if (term.length < 2 || term.length > 120) throw Error('Búsqueda no válida')
      const result = await searchCatalog([{
        name:'Audius',async search(term,offset) {
          const [a,b]=await Promise.allSettled([fullSearch(term,offset),audius.search(term,offset)])
          if(a.status==='rejected'&&b.status==='rejected') throw Error('Audius no responde')
          const data=a.status==='fulfilled'?a.value:{tracks:[],artists:[],sets:[]}
          const extra=b.status==='fulfilled'?b.value:[]
          return {tracks:[...data.tracks,...extra],artists:data.artists.map(x=>({...x,source:'Audius' as const})),
            releases:data.sets.map(x=>({...x,source:'Audius' as const})),
            more:[data.tracks,data.artists,data.sets,extra].some(x=>x.length>=24),partial:a.status==='rejected'||b.status==='rejected'}
        }
      },{
        name:'Archive',async search(term,offset) {
          const albums=await releases(term,Math.floor(offset/24),4)
          const results=await Promise.allSettled(albums.map((a: {id:string})=>openRelease(a.id)))
          if(albums.length && results.every(r=>r.status==='rejected')) throw Error('Archivo no responde')
          return {tracks:results.flatMap(r=>r.status==='fulfilled'?r.value:[]),more:albums.length>=4,
            partial:results.some(r=>r.status==='rejected')}
        }
      },{name:'Jamendo',search:searchOpenMusic}],term,offset,s.prefs.clean,s.prefs.blocks)
      if(result.providers.every(x=>x.status==='error'))throw Error('No se pudo consultar el catálogo')
      remember({tracks:result.recordings.flatMap(g=>g.alternatives)})
      return result
    }
    if(entity==='artists' && provider==='Jamendo' && /^\d+$/.test(ref||'')) {
      const known=[...seen.values(),...s.tracks].find(t=>t.source==='Jamendo'&&t.artistId===ref&&allowed(t))
      if(!known)throw Error('Vuelve a buscar el artista')
      if(action==='tracks') {
        const batch=await searchOpenMusic(known.artist,offset,true)
        return remember({tracks:batch.tracks.filter(t=>t.artistId===ref&&allowed(t)),nextOffset:batch.more?offset+24:null})
      }
      if(action==='releases') return {releases:[],nextOffset:null}
      if(!action) return {id:ref,name:known.artist,source:'Jamendo',identity:'provider-scoped'}
    }
    if (entity === 'artists' && provider === 'Audius' && /^[\w-]{1,60}$/.test(ref || '')) {
      if (action === 'tracks') {
        const rows=await artistTracks(ref,offset)
        return remember({tracks:rows.filter(allowed),nextOffset:rows.length>=24?offset+24:null})
      }
      if (action === 'releases') {
        const rows=await artistReleases(ref,offset)
        return {releases:rows.filter(a=>!s.prefs.blocks.some(b=>norm(b)===norm(a.artist))),nextOffset:rows.length>=24?offset+24:null}
      }
      if (!action) {
        const p=await artistProfile(ref)
        if(s.prefs.blocks.some(b=>norm(b)===norm(p.name)))throw Error('Artista bloqueado')
        return {...p,source:'Audius',identity:'provider-scoped'}
      }
    }
    if(entity==='releases' && provider==='Audius' && /^[\w-]{1,60}$/.test(ref || '')) {
      const release=await getSet(ref)
      return remember({...release,id:ref,source:provider,tracks:release.tracks.filter(allowed)})
    }
    if(entity==='recordings') {
      const t=find(decodeURIComponent(provider||''))
      if(!t||!allowed(t))throw Error('Grabación no disponible')
      if(ref==='lyrics')return {status:'unavailable'}
      return {track:t,availability:t.free&&t.status!=='unavailable'?'candidate':'metadata-only'}
    }
    if(entity==='playback' && provider==='resolve' && d?.territory==='ES' && typeof d.recordingId==='string') {
      const t=retain(d.recordingId)
      if(!allowed(t))throw Error('Grabación no disponible')
      const result=await resolve(t,[...seen.values(),...s.tracks].filter(allowed),[audius,archive,jamendo])
      return {...result,territory:'ES',territoryVerified:false,fullPlaybackVerified:false}
    }
    if(entity==='discover') {
      const hot=await audius.trending(0).catch(()=>[])
      const tracks=recommend([...new Map([...s.tracks,...hot].map(t=>[t.id,t])).values()],s).slice(0,30)
      remember({tracks})
      return {recommendations:tracks,recentFromRecommendations:tracks.filter(t=>t.date&&Number.isFinite(Date.parse(t.date))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12),algorithm:'local-rules'}
    }
    throw Error('Esta función requiere el servidor privado')
  }
  if (op === 'state' || op === 'export') return s
  if (op === 'studio' && s.prefs.studio) return { authorized: true }
  if (op === 'commercial') return commercial(params.get('q') || '', Number(params.get('page')) * 20)
  if (op === 'releases')
    return releases(params.get('q') || '', Number(params.get('page')), params.has('compact') ? 4 : 18)
  if (op === 'archive') return remember({ tracks: await openRelease(id) })
  if (op === 'catalog') {
    const genre = params.get('genre')
    if (genre)
      return remember({ tracks: await audius.trending(Number(params.get('offset')) || 0, genre) })
    const set = params.get('set'),
      artist = params.get('artist'),
      q = params.get('q'),
      offset = Number(params.get('offset')) || 0
    if (set) return remember(await getSet(set))
    if (artist) return remember({ tracks: await artistTracks(artist, offset) })
    if (q) {
      const [summary, more] = await Promise.allSettled([fullSearch(q, offset), audius.search(q, offset)])
      if (summary.status === 'rejected' && more.status === 'rejected')
        throw Error('El catálogo no responde.')
      const r = summary.status === 'fulfilled' ? summary.value : { tracks: [], artists: [], sets: [] }
      const byId = new Map(
        [...r.tracks, ...(more.status === 'fulfilled' ? more.value : [])].map((t) => [t.id, t]),
      )
      return remember({
        ...r,
        tracks: [...byId.values()].sort((a, b) => Number(b.free) - Number(a.free)),
      })
    }
    return remember({ tracks: await audius.trending(offset) })
  }
  if (op === 'radar') {
    const rows: Track[] = []
    let errors = 0
    for (const f of s.follows) {
      try {
        if(f.source==='Jamendo')rows.push(...(await searchOpenMusic(f.name,0,true)).tracks.filter(t=>t.artistId===f.id))
        else if(f.source==='Audius')rows.push(...(await audius.recent(f.id)))
      } catch {
        errors++
      }
    }
    if (errors && errors === s.follows.length) throw Error('No se pudo actualizar el radar')
    return d
      ? { errors }
      : remember({ tracks: rows.sort((a, b) => b.date.localeCompare(a.date)) }).tracks
  }
  if (op === 'stream') return resolve(retain(id), s.tracks, [audius, archive, jamendo])
  if (op === 'versions') return s.versions[id] || []
  if (op === 'stats') {
    const days = Number(params.get('days')),
      end = Date.now() - Number(params.get('offset')) * 86400000
    return s.plays
      .filter(
        (p) => Date.parse(p.played) <= end && (!days || Date.parse(p.played) > end - days * 86400000),
      )
      .map((p) => ({
        ...p,
        artist: find(p.track)?.artist,
        genre: find(p.track)?.genre,
        day: p.played.slice(0, 10),
      }))
  }
  if (op === 'failure') {
    console.warn('WAVE', d.reason)
    return
  }
  if (op !== 'action') throw Error('Requiere el servidor privado')
  let result = {}
  const stale = () => {
    throw Error('Hay cambios en otra pestaña. Vuelve a intentarlo.')
  }
  switch (id) {
    case 'erase':
      localStorage.removeItem(store)
      return true
    case 'like':
      retain(d.id)
      s.likes = s.likes.filter((x) => x !== d.id)
      if (d.on) s.likes.unshift(d.id)
      break
    case 'follow': {
      const t = retain(d.id)
      s.follows = s.follows.filter((x) => x.id !== t.artistId)
      if (d.on) s.follows.unshift({ id: t.artistId, name: t.artist, source: t.source })
      break
    }
    case 'prefs':
      if (s.rev !== d.rev) stale()
      s.me.name = d.name.trim() || s.me.name
      s.prefs = d.prefs
      s.rev++
      break
    case 'play': {
      if (s.prefs.private) return true
      retain(d.track)
      const prev = s.plays.find((x: any) => x.id === d.id)
      if (prev) prev.seconds = Math.max(prev.seconds, d.seconds)
      else s.plays.unshift({ ...d, played: new Date().toISOString() })
      break
    }
    case 'delete-list':
      s.lists = s.lists.filter((l) => l.id !== d.id)
      delete s.versions[d.id]
      break
    case 'list': {
      const k = d.id || crypto.randomUUID(),
        prev = s.lists.find((l) => l.id === k)
      if (d.id && prev?.rev !== d.rev) stale()
      d.ids.forEach(retain)
      if (prev) s.versions[k] = [prev, ...(s.versions[k] || [])].slice(0, 20)
      s.lists = [
        { ...d, id: k, owner: s.me.id, rev: d.rev + 1, visibility: 'private' },
        ...s.lists.filter((l) => l.id !== k),
      ]
      result = { id: k }
      break
    }
    default:
      throw Error('Requiere el servidor privado')
  }
  localStorage.setItem(store, JSON.stringify(s))
  return result
}
