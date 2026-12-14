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
// Artist pages use the actual channel uploads, not a text search for its name.
export async function youtubeChannelPage(channelId: string, pageToken = '', request = remote) {
  if (!process.env.YOUTUBE_KEY) throw Error('YouTube sin credenciales')
  if (!/^UC[\w-]{22}$/.test(channelId)) throw Error('Canal inválido')
  const headers = { 'X-Goog-Api-Key': process.env.YOUTUBE_KEY }
  const get=(part:string,params:Record<string,string>)=>request('YouTube','https://www.googleapis.com/youtube/v3/'+part+'?'+new URLSearchParams(params),1800000,headers)
  const channel=(await get('channels',{part:'snippet,contentDetails',id:channelId})).items?.find((x:any)=>x.id===channelId)
  const playlist=channel?.contentDetails?.relatedPlaylists?.uploads
  if(typeof playlist!=='string'||!/^UU[\w-]{22}$/.test(playlist))return {videos:[],nextPageToken:''}
  const page=await get('playlistItems',{part:'contentDetails',playlistId:playlist,maxResults:'50',...(pageToken?{pageToken}:{})})
  const ids=[...new Set<string>((page.items||[]).map((x:any)=>x.contentDetails?.videoId).filter((x:unknown)=>typeof x==='string'&&/^[\w-]{11}$/.test(x)))]
  const details=ids.length?await get('videos',{part:'snippet,status',id:ids.join(',')}):{items:[]}
  const byId=new Map<string,any>((details.items||[]).map((x:any)=>[x.id,x]))
  const image=channel?.snippet?.thumbnails?.high?.url||channel?.snippet?.thumbnails?.default?.url
  const artistImage=typeof image==='string'&&/^https:\/\/(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|ggpht\.com|ytimg\.com)\//i.test(image)?image:undefined
  const videos=ids.flatMap(id=>{
    const v=byId.get(id),s=v?.snippet
    if(s?.channelId!==channelId||s.categoryId!=='10'||v.status?.privacyStatus!=='public'||v.status?.embeddable!==true||typeof s.title!=='string'||typeof s.channelTitle!=='string'||typeof s.publishedAt!=='string')return []
    return [{id,channelId,artist:s.channelTitle,channel:s.channelTitle,title:s.title,date:s.publishedAt.slice(0,10),music:true,embeddable:true,artistImage,artistDescription:typeof channel?.snippet?.description==='string'?channel.snippet.description.slice(0,1000):undefined}]
  })
  return {videos,nextPageToken:typeof page.nextPageToken==='string'?page.nextPageToken:''}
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
