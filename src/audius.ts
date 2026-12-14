const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
import type { Track, Source } from '../src/model.ts'
import { equivalent, norm } from '../src/identity.ts'
export interface CatalogProvider {
  name: Source
  search(q: string, offset: number): Promise<Track[]>
  detail(ref: string): Promise<Track>
  recent(artist: string): Promise<Track[]>
}
export interface PlaybackProvider {
  name: Source
  resolve(t: Track): Promise<string[]>
}
type Info = {
  calls: number
  failures: number
  consecutive: number
  until: number
  ms: number
  last?: string
}
export const metrics: Record<string, Info> = {}
const cache = new Map<string, { value: unknown; until: number }>(),
  flying = new Map<string, Promise<any>>()
const slots: Record<string, number> = {}
export async function remote(
  name: string,
  url: string,
  ttl = 180000,
  headers: Record<string, string> = {},
): Promise<any> {
  const prev = cache.get(url)
  if (prev && prev.until > Date.now()) return prev.value
  if (flying.has(url)) return flying.get(url)
  const info = (metrics[name] ??= { calls: 0, failures: 0, consecutive: 0, until: 0, ms: 0 })
  if (info.until > Date.now()) throw Error('Circuito en pausa')
  const load = async () => {
    for (let i = 0; i < 2; i++) {
      const slot = Math.max(slots[name] || 0, Date.now())
      if (slot - Date.now() > 5000) throw Error('Cola llena')
      slots[name] = slot + (name === 'MusicBrainz' ? 1100 : name === 'iTunes' ? 3000 : 225)
      await wait(slot - Date.now())
      if (info.until > Date.now()) throw Error('Circuito en pausa')
      const start = Date.now()
      info.calls++
      let retry = true
      try {
        const res = await fetch(url, { headers, signal: AbortSignal.timeout(12000) })
        info.ms = Date.now() - start
        info.last = new Date().toISOString()
        if (!res.ok) {
          retry = res.status >= 500
          if (res.status === 429)
            info.until = Date.now() + 1000 * Math.max(60, Number(res.headers.get('retry-after')) || 60)
          throw Error('HTTP ' + res.status)
        }
        const value = await res.json()
        info.consecutive = 0
        if (ttl) {
          if (cache.size >= 80) cache.delete(cache.keys().next().value!)
          cache.set(url, { value, until: Date.now() + ttl })
        }
        return value
      } catch (e) {
        info.failures++
        if (++info.consecutive >= 4) info.until = Math.max(info.until, Date.now() + 60000)
        if (!retry || i === 1 || info.until > Date.now()) throw e
        await wait(450 * 2 ** i + Math.random() * 200)
      }
    }
  }
  const task = load().finally(() => flying.delete(url))
  flying.set(url, task)
  return task
}
const https = (s: unknown): s is string => typeof s === 'string' && s.startsWith('https://')
// Revisión de diciembre de 2026. Atribución oficial sin acreditar.
const held = new Set(['wVro19r', 'o4EV9J2', 'XjBOMxZ', 'o4GWJ', 'A921v'])
export function eligible(x: any) {
  return (
    x?.is_stream_gated === false &&
    x?.access?.stream === true &&
    x.stream_conditions == null &&
    x.is_available !== false &&
    !x.is_delete &&
    !x.is_unlisted &&
    !x.is_scheduled_release &&
    x.is_streamable !== false &&
    !x.allowed_api_keys?.length
  )
}
export async function resolve(t: Track, candidates: Track[], providers: PlaybackProvider[]) {
  const sources = [t, ...candidates.filter((o) => o.id !== t.id && equivalent(t, o))]
  for (const s of sources) {
    if (!s.free || s.status === 'unavailable') continue
    const adapter = providers.find((p) => p.name === s.source)
    if (!adapter) continue
    try {
      const urls = await adapter.resolve(s)
      if (urls.length) return { status: 'playable', source: s.source, urls, ref: s.ref }
    } catch {
      continue
    }
  }
  return { status: 'unavailable', urls: [] }
}

export function createAudius(
  key: (ns: string, id: string) => string,
  headers: () => Record<string, string>,
) {
  const base = 'https://api.audius.co/v1/'
  const au = async (path: string, ttl?: number) =>
    (await remote('Audius', base + path, ttl, headers())).data
  function mapAu(x: any): Track {
    const approved = eligible(x) && !held.has(x.id)
    const art = x.artwork?.['480x480'],
      date = x.release_date || x.created_at || ''
    return {
      source: 'Audius',
      ref: x.id,
      id: key('a', x.id),
      title: x.title.trim(),
      artist: x.user.name,
      artistId: x.user.id,
      verified: !!x.user.is_verified,
      album: x.album_backlink?.playlist_name,
      version: x.remix_of?.tracks?.length ? 'remix' : 'as-listed',
      genre: x.genre || '',
      date,
      year: Number(date.slice(0, 4)) || 0,
      seconds: x.duration,
      isrc: x.isrc || undefined,
      explicit: x.parental_warning_type ? x.parental_warning_type === 'explicit' : undefined,
      mood: x.mood,
      key: x.musical_key,
      bpm: x.bpm,
      link: 'https://audius.co' + x.permalink,
      thumb: https(x.artwork?.['150x150']) ? x.artwork['150x150'] : undefined,
      cover: https(art) ? art : undefined,
      mirrors: https(art)
        ? (x.artwork.mirrors || [])
            .filter(https)
            .slice(0, 3)
            .map((m: string) => m + new URL(art).pathname)
        : [],
      status: approved ? 'detected' : 'unavailable',
      territory: 'Sin verificar',
      free: approved,
    }
  }
  const makeAu = (rows: any[]) =>
    rows.filter((x) => x?.user && x.title && /^[\w-]+$/.test(x.id)).map(mapAu)
  async function artistTracks(id: string, offset = 0) {
    return makeAu(await au(
      'users/' + encodeURIComponent(id) + '/tracks?' +
      new URLSearchParams({ sort: 'date', limit: '24', offset: String(offset) }),
      900000,
    ))
  }
  const audius: CatalogProvider &
    PlaybackProvider & { trending(offset: number, genre?: string): Promise<Track[]> } = {
    name: 'Audius',
    async search(q, offset = 0) {
      return makeAu(
        await au(
          'tracks/search?' + new URLSearchParams({ query: q, limit: '24', offset: String(offset) }),
        ),
      )
    },
    async trending(offset, genre = '') {
      return makeAu(
        await au(
          'tracks/trending?limit=24' +
            (offset ? '&offset=' + offset : '') +
            (genre ? '&genre=' + encodeURIComponent(genre) : ''),
        ),
      )
    },
    async recent(id) {
      return artistTracks(id)
    },
    async detail(id) {
      return mapAu(await au('tracks/' + encodeURIComponent(id), 0))
    },
    async resolve(t) {
      if (t.source !== 'Audius' || held.has(t.ref) || !t.free || !/^\w+$/.test(t.ref)) return []
      const path = 'tracks/' + t.ref
      const [x, a] = await Promise.all([au(path, 0), au(path + '/access-info', 0)])
      if (x.id !== t.ref || !eligible(x) || !eligible(a) || x.duration < 1) return []
      const urls: string[] = []
      if (https(x.stream?.url)) urls.push(x.stream.url)
      // The public stream route performs the provider's own failover and access check.
      urls.push(base + path + '/stream')
      return urls
    },
  }
  function publicSet(a: any) {
    return (
      a?.id &&
      !a.is_private &&
      !a.is_delete &&
      !a.is_scheduled_release &&
      !a.is_stream_gated &&
      !a.stream_conditions
    )
  }
  async function fullSearch(q: string, offset: number) {
    const data = await au(
      'search/full?' + new URLSearchParams({ query: q, limit: '24', offset: String(offset) }),
    )
    // The global search can miss an exact artist; ask the dedicated index as well.
    const users: any[] = [...(data.users || [])]
    if (!users.some((x) => typeof x.name === 'string' && norm(x.name) === norm(q))) {
      try {
        const extra = await au(
          'users/search?' + new URLSearchParams({ query: q, limit: '24', offset: String(offset) }),
        )
        if (Array.isArray(extra)) users.push(...extra)
      } catch {
        // Preserve the combined search when the supplementary endpoint fails.
      }
    }
    const artists = [...new Map(users
      .filter((x) => x?.id && typeof x.name === 'string')
      .map((x) => [x.id, {
        id: x.id, name: x.name, art: x.profile_picture?.['480x480'], verified: !!x.is_verified,
      }])).values()]
    // Supplement broad search with the actual profile's tracks, without claiming
    // that a similarly named account is the commercial artist.
    const exact = artists.filter((a) => norm(a.name).replaceAll(' ', '') === norm(q).replaceAll(' ', ''))
      .sort((a, b) => Number(b.verified) - Number(a.verified)).slice(0, 2)
    const additional = await Promise.allSettled(exact.map((a) => artistTracks(a.id, offset)))
    const tracks = [...new Map([
      ...makeAu(data.tracks || []),
      ...additional.flatMap((r) => r.status === 'fulfilled' ? r.value : []),
    ].map((t) => [t.id, t])).values()]
    return {
      tracks,
      artists,
      sets: [...(data.albums || []), ...(data.playlists || [])].filter(publicSet).map((x) => ({
        id: x.id,
        name: x.playlist_name,
        artist: x.user.name,
        album: x.is_album,
        art: x.artwork?.['480x480'],
      })),
    }
  }
  async function artistProfile(id: string) {
    const x = await au('users/' + encodeURIComponent(id), 900000)
    if (!x || x.id !== id || x.is_deactivated || x.is_available === false) throw Error('Perfil no disponible')
    return { id: x.id as string, name: String(x.name || ''), art: https(x.profile_picture?.['480x480']) ? x.profile_picture['480x480'] as string : undefined, verified: !!x.is_verified }
  }
  async function artistReleases(id: string, offset = 0) {
    const rows = await au('users/' + encodeURIComponent(id) + '/albums?' + new URLSearchParams({ limit: '24', offset: String(offset) }), 900000)
    return (Array.isArray(rows) ? rows : []).filter(publicSet).map((x: any) => ({
      id: String(x.id), name: String(x.playlist_name), artist: String(x.user?.name || ''), album: true, art: https(x.artwork?.['480x480']) ? x.artwork['480x480'] : undefined,
    }))
  }
  async function getSet(id: string) {
    const key = 'playlists/' + encodeURIComponent(id)
    const [info] = await au(key)
    if (!publicSet(info)) throw Error('Colección restringida')
    const tracks = makeAu(await au(key + '/tracks'))
    return { name: info.playlist_name, artist: info.user.name, album: info.is_album, tracks }
  }

  return { audius, fullSearch, getSet, artistTracks, artistProfile, artistReleases }
}
