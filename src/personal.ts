import { archive, commercial, releases, openRelease } from './catalog.ts'
import { createAudius, resolve } from './audius.ts'
import { defaults, type Track, type List } from './model.ts'
import { searchCatalog } from './wave-catalog.ts'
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
      }],term,offset,s.prefs.clean,s.prefs.blocks)
      if(result.providers.every(x=>x.status==='error'))throw Error('No se pudo consultar el catálogo')
      remember({tracks:result.recordings.flatMap(g=>g.alternatives)})
      return result
    }
    if (entity === 'artists' && provider === 'Audius' && /^[\w-]{1,60}$/.test(ref || '')) {
      if (action === 'tracks') {
        const rows=await artistTracks(ref,offset)
        return remember({tracks:rows,nextOffset:rows.length>=24?offset+24:null})
      }
      if (action === 'releases') {
        const rows=await artistReleases(ref,offset)
        return {releases:rows,nextOffset:rows.length>=24?offset+24:null}
      }
      if (!action) return {...await artistProfile(ref),source:'Audius',identity:'provider-scoped'}
    }
    if(entity==='recordings' && ref==='lyrics') return {status:'unavailable'}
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
        rows.push(...(await audius.recent(f.id)))
      } catch {
        errors++
      }
    }
    if (errors && errors === s.follows.length) throw Error('No se pudo actualizar el radar')
    return d
      ? { errors }
      : remember({ tracks: rows.sort((a, b) => b.date.localeCompare(a.date)) }).tracks
  }
  if (op === 'stream') return resolve(retain(id), s.tracks, [audius, archive])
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
