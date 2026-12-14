import { remote, type PlaybackProvider } from './audius.ts'
import type { Track } from './model.ts'
export const cc = 'https://creativecommons.org/licenses/by/4.0/'
const origin = 'https://archive.org'
const valid = (id: string) => /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,150}$/.test(id)
export async function releases(q: string, page: number, size = 18) {
  const words = q
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
  const params = new URLSearchParams({
    q:
      'collection:netlabels AND mediatype:audio AND licenseurl:"' +
      cc +
      '"' +
      words.map((w) => ' AND "' + w + '"').join(''),
    output: 'json',
    rows: String(size),
    page: String(page + 1),
  })
  for (const field of ['identifier', 'title', 'creator']) params.append('fl[]', field)
  const data = await remote('Archive', origin + '/advancedsearch.php?' + params)
  return data.response.docs
    .filter((r: any) => valid(r.identifier))
    .map((r: any) => ({
      id: r.identifier,
      title: String(r.title || r.identifier),
      artist: String(r.creator || 'Netlabels'),
    }))
}
const duration = (s: string) =>
  String(s)
    .split(':')
    .reduce((n, x) => n * 60 + Number(x), 0)
export function archiveTracks(id: string, data: any): Track[] {
  const m = data?.metadata
  if (
    !valid(id) ||
    m?.identifier !== id ||
    m.licenseurl !== cc ||
    ![m.collection].flat().includes('netlabels') ||
    m['access-restricted-item'] ||
    data.is_dark
  )
    return []
  return data.files
    .filter(
      (f: any) =>
        /\.mp3$/i.test(f.name) &&
        !/[\\/?#]/.test(f.name) &&
        !f.private &&
        duration(f.length) > 0 &&
        Number.isFinite(duration(f.length)),
    )
    .map((f: any) => {
      const artist = String(f.creator || m.creator || 'Netlabels'),
        date = String(m.date || m.publicdate || '')
      return {
        source: 'Archive',
        ref: id,
        id: 'ia-' + id + ':' + encodeURIComponent(f.name),
        artistId: id,
        artist,
        title: String(f.title || f.name),
        album: String(m.title || id),
        genre: String(f.genre || 'Netlabels'),
        seconds: Math.round(duration(f.length)),
        date,
        year: Number(date.slice(0, 4)) || 0,
        version: 'as-listed',
        status: 'detected',
        free: true,
        territory: 'CC BY 4.0',
        link: origin + '/details/' + id,
        cover: origin + '/services/img/' + id,
      }
    })
}
export async function openRelease(id: string, ttl = 180000) {
  if (!valid(id)) throw Error('Referencia no válida')
  const tracks = archiveTracks(id, await remote('Archive', origin + '/metadata/' + id, ttl))
  if (!tracks.length) throw Error('No hay MP3 accesibles con licencia CC BY 4.0 en este lanzamiento.')
  return tracks
}
export const archive: PlaybackProvider = {
  name: 'Archive',
  async resolve(t) {
    const tracks = await openRelease(t.ref, 0)
    if (!tracks.some((x) => x.id === t.id)) return []
    return [origin + '/download/' + t.ref + '/' + t.id.split(':')[1]]
  },
}
// Only external catalogue links, never previews or audio from this API.
function appleLink(value: unknown): string | undefined {
  if (typeof value !== 'string') return
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password &&
        ['music.apple.com', 'itunes.apple.com'].includes(url.hostname))
      return url.href
  } catch {
    return
  }
}
export async function commercial(term: string, offset: number) {
  const params = new URLSearchParams({
    term,
    country: 'es',
    media: 'music',
    entity: 'song',
    limit: '20',
    offset: String(offset),
  })
  const r = await remote('iTunes', 'https://itunes.apple.com/search?' + params, 300000)
  return r.results
    .filter((x: any) => appleLink(x.trackViewUrl) && x.trackId &&
      typeof x.trackName === 'string' && typeof x.artistName === 'string')
    .map((x: any) => ({
      id: x.trackId,
      explicit: x.trackExplicitness === 'explicit',
      title: x.trackName,
      artist: x.artistName,
      album: typeof x.collectionName === 'string' ? x.collectionName : undefined,
      url: appleLink(x.trackViewUrl),
      artistId: x.artistId,
      albumId: x.collectionId,
      artistUrl: appleLink(x.artistViewUrl),
      albumUrl: appleLink(x.collectionViewUrl),
    }))
}
