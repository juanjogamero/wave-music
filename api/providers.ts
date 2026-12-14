import { createHash } from 'node:crypto'
import type { Track } from '../src/model.ts'
import {
  createAudius,
  remote,
  resolve as route,
  type CatalogProvider,
  type PlaybackProvider,
} from '../src/audius.ts'
export { remote, metrics, eligible, type CatalogProvider, type PlaybackProvider } from '../src/audius.ts'
const key = (ns: string, id: string) =>
  createHash('sha256')
    .update(ns + '|' + id)
    .digest('hex')
    .slice(0, 32)

export const { audius, fullSearch, getSet } = createAudius(key, (): Record<string, string> =>
  process.env.AUDIUS_KEY ? { 'x-api-key': process.env.AUDIUS_KEY } : {},
)
export function resolve(t: Track, candidates: Track[], providers: PlaybackProvider[] = [audius]) {
  return route(t, candidates, providers)
}
const mbBase = 'https://musicbrainz.org/ws/2/'
function mb(path: string) {
  const contact = process.env.MUSICBRAINZ_CONTACT
  if (!contact) throw Error('Falta contacto para MusicBrainz')
  return remote('MusicBrainz', mbBase + path, 3600000, {
    'User-Agent': 'WaveMusic/0.1 (' + contact + ')',
  })
}
function mapMb(x: any): Track {
  const album = x.releases?.[0],
    artist = x['artist-credit']?.[0]?.artist,
    date = x['first-release-date'] || ''
  return {
    source: 'MusicBrainz',
    id: key('m', x.id),
    ref: x.id,
    artist: artist?.name || 'Sin crédito',
    artistId: artist?.id || '',
    title: x.title,
    seconds: Math.round((x.length || 0) / 1000),
    album: album?.title,
    genre: x.genres?.[0]?.name || '',
    isrc: x.isrcs?.[0],
    date,
    year: Number(date.slice(0, 4)) || 0,
    version: x.disambiguation || 'as-listed',
    status: 'detected',
    territory: 'Sin audio',
    free: false,
    link: 'https://musicbrainz.org/recording/' + x.id,
  }
}
export const musicbrainz: CatalogProvider = {
  name: 'MusicBrainz',
  async search(q, offset) {
    return (
      await mb('recording?fmt=json&limit=24&offset=' + offset + '&query=' + encodeURIComponent(q))
    ).recordings.map(mapMb)
  },
  async recent(id) {
    return (
      await mb(
        'recording?fmt=json&limit=24&query=' +
          encodeURIComponent(
            'arid:' +
              id +
              ' AND firstreleasedate:[' +
              new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10) +
              ' TO *]',
          ),
      )
    ).recordings.map(mapMb)
  },
  async detail(id) {
    return mapMb(
      await mb('recording/' + encodeURIComponent(id) + '?fmt=json&inc=artists+releases+isrcs'),
    )
  },
}
// Search the live catalog, independently of our downloaded channel index.
export async function youtubePage(q: string, pageToken = '', request = remote) {
  if (!process.env.YOUTUBE_KEY) throw Error('YouTube sin credenciales')
  const headers = { 'X-Goog-Api-Key': process.env.YOUTUBE_KEY }
  const base = 'https://www.googleapis.com/youtube/v3/'
  const data = await request('YouTube', base + 'search?' + new URLSearchParams({
    part: 'snippet', type: 'video', videoCategoryId: '10', order: 'relevance',
    regionCode: 'ES', maxResults: '50', q, ...(pageToken ? { pageToken } : {}),
  }), 1800000, headers)
  const ids = [...new Set<string>((data.items || []).map((x: any) => x.id?.videoId).filter((x: unknown) => typeof x === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(x)))]
  const details = ids.length ? await request('YouTube', base + 'videos?' + new URLSearchParams({
    part: 'snippet,status', id: ids.join(','),
  }), 1800000, headers) : {items: []}
  const byId = new Map<string, any>((details.items || []).map((x: any) => [x.id,x]))
  const videos = ids.flatMap(id => {
    const x = byId.get(id)
    if (!x || x.status?.privacyStatus !== 'public' || x.snippet?.categoryId !== '10' || !/^UC[\w-]{22}$/.test(x.snippet?.channelId || '') || typeof x.snippet?.publishedAt !== 'string') return []
    return [{ id, channelId: x.snippet.channelId, artist: x.snippet.channelTitle,
      date: x.snippet.publishedAt.slice(0, 10), title: x.snippet.title,
      channel: x.snippet.channelTitle, music: true, embeddable: x.status.embeddable === true,
      url: 'https://www.youtube.com/watch?v=' + encodeURIComponent(id) }]
  })
  return {videos, nextPageToken: typeof data.nextPageToken === 'string' ? data.nextPageToken : ''}
}
// Compatibility with existing callers.
export async function youtube(q: string) {
  return (await youtubePage(q)).videos
}
// Never include SoundCloud in the routing table until the permitted use is confirmed.
export const soundcloud = {
  name: 'SoundCloud',
  enabled: false,
  reason: 'Requiere autorización, plan y revisión de términos',
} as const
