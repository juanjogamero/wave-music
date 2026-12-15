import { createHash } from 'node:crypto'
import type { Track } from '../src/model.ts'
import type { PlaybackProvider } from '../src/audius.ts'
import type { SearchAdapter } from '../src/wave-catalog.ts'
import { remote } from '../src/audius.ts'

/*
 * Catálogo de Apple (iTunes Search API, gratuita y sin clave): canciones, artistas y álbumes de
 * cualquier artista comercial, con portadas. El audio es la preescucha oficial de 30 s que Apple
 * publica (previewUrl). No hay audio completo. Se activa salvo WAVE_ITUNES=0.
 */
const base = 'https://itunes.apple.com/'
const PAGE = 24
const MAX = 200
// La preescucha de 30 s solo se usa si el propietario la pide expresamente (WAVE_ITUNES_PREVIEW=1).
export const previewEnabled = () => process.env.WAVE_ITUNES_PREVIEW === '1'
export const itunesEnabled = () => process.env.WAVE_ITUNES !== '0'
const key = (id: string | number) => createHash('sha256').update('i|' + id).digest('hex').slice(0, 32)
const art = (u: unknown) =>
  typeof u === 'string' && u.startsWith('https://') ? u.replace(/\/\d+x\d+bb\./, '/600x600bb.') : undefined
const appleLink = (u: unknown) => {
  try {
    const x = new URL(String(u))
    return x.protocol === 'https:' && ['music.apple.com', 'itunes.apple.com'].includes(x.hostname) ? x.href : ''
  } catch {
    return ''
  }
}
// Solo se acepta audio servido por los dominios de Apple.
export const previewHost = (u: unknown): u is string => {
  try {
    const x = new URL(String(u))
    return x.protocol === 'https:' && /(^|\.)(mzstatic\.com|itunes\.apple\.com)$/.test(x.hostname)
  } catch {
    return false
  }
}
const get = (path: string, params: Record<string, string>, ttl = 600000) =>
  remote('iTunes', base + path + '?' + new URLSearchParams({ country: 'ES', ...params }), ttl)

export function mapSong(x: any): Track | undefined {
  if (x?.wrapperType !== 'track' || x.kind !== 'song' || !x.trackId || !x.trackName || !x.artistName) return
  const date = typeof x.releaseDate === 'string' ? x.releaseDate.slice(0, 10) : ''
  const cover = art(x.artworkUrl100)
  return {
    source: 'iTunes',
    id: key(x.trackId),
    ref: String(x.trackId),
    artistId: String(x.artistId || ''),
    artist: String(x.artistName),
    title: String(x.trackName),
    seconds: Math.round((Number(x.trackTimeMillis) || 0) / 1000),
    version: /\b(remix|live|en vivo|acoustic|acústico|sped up|slowed)\b/i.test(x.trackName) ? 'variant' : 'as-listed',
    album: x.collectionName ? String(x.collectionName) : undefined,
    genre: String(x.primaryGenreName || ''),
    year: Number(date.slice(0, 4)) || 0,
    date,
    explicit: x.trackExplicitness === 'explicit' ? true : x.trackExplicitness === 'notExplicit' ? false : undefined,
    link: appleLink(x.trackViewUrl),
    // El audio completo se busca al reproducir (YouTube u otros proveedores), no viene de Apple.
    status: 'detected',
    territory: 'ES',
    free: true,
    preview: previewEnabled(),
    thumb: cover,
    cover,
  }
}
const mapArtist = (x: any) => ({ id: String(x.artistId), name: String(x.artistName), source: 'iTunes' as const })
const mapAlbum = (x: any) => ({
  id: String(x.collectionId), name: String(x.collectionName), artist: String(x.artistName),
  album: true, art: art(x.artworkUrl100), source: 'iTunes' as const,
})
const rows = (r: any, type: string) => (r?.results || []).filter((x: any) => x.wrapperType === type)

export const itunes = {
  adapter: {
    name: 'iTunes',
    async search(term: string, offset: number) {
      const limit = String(Math.min(MAX, offset + PAGE))
      // El límite de Apple es de unas 20 peticiones por minuto: solo dos por búsqueda.
      // Los álbumes se derivan de las propias canciones encontradas.
      const [s, a] = await Promise.allSettled([
        get('search', { term, media: 'music', entity: 'song', limit }),
        get('search', { term, media: 'music', entity: 'musicArtist', limit }),
      ])
      if (s.status === 'rejected' && a.status === 'rejected') throw Error('iTunes no responde')
      const found: any[] = s.status === 'fulfilled' ? s.value.results : []
      const tracks = found.flatMap((x) => mapSong(x) || []).slice(offset, offset + PAGE)
      const artists = a.status === 'fulfilled' ? (a.value.results as any[]).filter((x) => x.artistId && x.artistName).map(mapArtist).slice(offset, offset + PAGE) : []
      const releases = [...new Map(found.filter((x) => x.collectionId && x.collectionName && x.artistName)
        .map((x) => [x.collectionId, mapAlbum(x)])).values()].slice(offset, offset + PAGE)
      return {
        tracks, artists, releases,
        more: offset + PAGE < MAX && [tracks, artists].some((x) => x.length >= PAGE),
        partial: s.status === 'rejected' || a.status === 'rejected',
      }
    },
  } satisfies SearchAdapter,
  playback: {
    name: 'iTunes',
    async resolve(t: Track) {
      if (t.source !== 'iTunes' || !/^\d{1,15}$/.test(t.ref)) return []
      const r = await get('lookup', { id: t.ref, entity: 'song' }, 1800000)
      const song = rows(r, 'track').find((x: any) => String(x.trackId) === t.ref)
      return previewHost(song?.previewUrl) ? [song.previewUrl] : []
    },
  } satisfies PlaybackProvider,
  async artist(id: string) {
    const x = rows(await get('lookup', { id, entity: 'musicArtist' }), 'artist')[0]
    if (!x) throw Error('Artista no encontrado')
    return { id, name: String(x.artistName), genre: String(x.primaryGenreName || '') }
  },
  async artistTracks(id: string, offset: number) {
    const r = await get('lookup', { id, entity: 'song', limit: String(Math.min(MAX, offset + PAGE)) })
    return rows(r, 'track').flatMap((x: any) => mapSong(x) || []).slice(offset, offset + PAGE)
  },
  async artistReleases(id: string, offset: number) {
    const r = await get('lookup', { id, entity: 'album', limit: String(Math.min(MAX, offset + PAGE)) })
    return rows(r, 'collection').map(mapAlbum).slice(offset, offset + PAGE)
  },
  async release(id: string) {
    const r = await get('lookup', { id, entity: 'song', limit: String(MAX) })
    const c = rows(r, 'collection')[0]
    if (!c) throw Error('Álbum no encontrado')
    return {
      name: String(c.collectionName), artist: String(c.artistName), album: true,
      tracks: rows(r, 'track').flatMap((x: any) => mapSong(x) || []),
    }
  },
}
