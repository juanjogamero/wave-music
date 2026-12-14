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

export const { audius, fullSearch, getSet, artistTracks, artistProfile, artistReleases } = createAudius(key, (): Record<string, string> =>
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
    credits = x['artist-credit']?.map((a: any) => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join(''),
    date = x['first-release-date'] || ''
  return {
    source: 'MusicBrainz',
    id: key('m', x.id),
    ref: x.id,
    artist: credits || artist?.name || 'Sin crédito',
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
export async function mbArtistSearch(term: string, offset: number) {
  const x = await mb('artist?fmt=json&limit=24&offset=' + offset + '&query=' + encodeURIComponent(term))
  return (x.artists || []).map((a: any) => ({ id: a.id as string, name: String(a.name), disambiguation: a.disambiguation }))
}
function mapMbRelease(a:any) {
  return {id:a.id as string,name:String(a.title),artist:String(a['artist-credit']?.map((x:any)=>(x.name || x.artist?.name || '')+(x.joinphrase||'')).join('') || ''),album:true,date:a.date}
}
export async function mbReleaseSearch(term:string,offset:number) {
  const x=await mb('release?fmt=json&limit=24&offset='+offset+'&query='+encodeURIComponent(term))
  return (x.releases || []).map(mapMbRelease)
}
export async function mbArtistProfile(id: string) {
  const a = await mb('artist/' + encodeURIComponent(id) + '?fmt=json')
  return { id: a.id as string, name: String(a.name), disambiguation: a.disambiguation, country: a.country }
}
export async function mbArtistTracks(id: string, offset: number) {
  const x = await mb('recording?fmt=json&limit=24&offset=' + offset + '&artist=' + encodeURIComponent(id) + '&inc=artist-credits+isrcs')
  return (x.recordings || []).map(mapMb) as Track[]
}
export async function mbArtistReleases(id: string, offset: number) {
  const x = await mb('release?fmt=json&limit=24&offset=' + offset + '&artist=' + encodeURIComponent(id) + '&inc=artist-credits')
  return (x.releases || []).map(mapMbRelease)
}
export async function mbRelease(id: string) {
  const x = await mb('release/' + encodeURIComponent(id) + '?fmt=json&inc=recordings+artist-credits+isrcs')
  const tracks: Track[] = (x.media || []).flatMap((m: any) => (m.tracks || []).map((t: any) =>
    mapMb({ ...t.recording, 'artist-credit': t.recording?.['artist-credit'] || t['artist-credit'] || x['artist-credit'],
      releases: [{title:x.title}], 'first-release-date': t.recording?.['first-release-date'] || x.date })))
  return { name: String(x.title), artist: String(x['artist-credit']?.[0]?.name || ''), album: true, tracks }
}
export async function youtube(q: string) {
  if (!process.env.YOUTUBE_KEY) throw Error('YouTube sin credenciales')
  const data = await remote(
    'YouTube',
    'https://www.googleapis.com/youtube/v3/search?' +
      new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoCategoryId: '10',
        order: 'relevance',
        regionCode: 'ES',
        videoEmbeddable: 'true',
        videoSyndicated: 'true',
        maxResults: '24',
        q,
      }),
    1800000,
    { 'X-Goog-Api-Key': process.env.YOUTUBE_KEY },
  )
  return data.items
    .filter((x: any) => /^[a-zA-Z0-9_-]{11}$/.test(x.id?.videoId))
    .map((x: any) => ({
      id: x.id.videoId,
      channelId: x.snippet.channelId,
      artist: x.snippet.channelTitle,
      date: x.snippet.publishedAt.slice(0, 10),
      title: x.snippet.title,
      channel: x.snippet.channelTitle,
      url: 'https://www.youtube.com/watch?v=' + encodeURIComponent(x.id.videoId),
    }))
}
// Never include SoundCloud in the routing table until the permitted use is confirmed.
export const soundcloud = {
  name: 'SoundCloud',
  enabled: false,
  reason: 'Requiere autorización, plan y revisión de términos',
} as const
