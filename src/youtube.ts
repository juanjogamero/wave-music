import { norm } from './identity.ts'
export type Video = {
  id: string
  title: string
  artist: string
  channel: string
  channelId: string
  date: string
  music?: boolean
  embeddable?: boolean
  artistImage?: string
  artistDescription?: string
}
export const isVideo = (s: unknown): s is string =>
  typeof s === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(s)
export function videoId(s: string) {
  try {
    const u = new URL(s)
    if (
      u.protocol !== 'https:' ||
      !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(
        u.hostname,
      )
    )
      return
    const id =
      u.hostname === 'youtu.be'
        ? u.pathname.slice(1)
        : u.pathname === '/watch'
          ? u.searchParams.get('v')
          : u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)$/)?.[1]
    return isVideo(id) ? id : undefined
  } catch {
    return
  }
}
export const variant = (v: Video) =>
  /\b(remix|bootleg|mashup|sped up|slowed|rework|edit)\b/i.test(v.title)
export function selectVideos(items: Video[], query: string) {
  const key = norm(query).replace(/\bj c\b/g, 'jc')
  const compact = (s: string) => norm(s).replaceAll(' ', '')
  const direct = videoId(query)
  if (direct)
    return [
      items.find((v) => v.id === direct) || {
        id: direct,
        title: 'Enlace de YouTube',
        channel: 'YouTube',
        artist: '',
        channelId: '',
        date: '',
      },
    ]
  if (!key) return []
  const words = key.split(' ')
  const score = (v: Video) =>
    Number(compact(v.artist) === compact(key)) * 10 +
    Number(!variant(v)) * 4 +
    Number(/ - |oficial|official|audio|visualizer/i.test(v.title)) * 2
  return items
    .filter((v) => {
      const s = norm(v.artist + ' ' + v.channel + ' ' + v.title)
      return words.every((w) => s.includes(w)) || compact(s).includes(compact(key))
    })
    .sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date))
}
type Index = { updated: number; items: Video[]; profiles?: Record<string, { image?: string; description?: string }> }
export function parseIndex(value: Index) {
  if (
    !Number.isFinite(value?.updated) ||
    value.updated * 1000 < Date.now() - 29 * 86400000 ||
    !Array.isArray(value.items)
  )
    throw Error('Índice caducado o no disponible')
  return value.items.filter(
    (v) =>
      v &&
      isVideo(v.id) &&
      /^UC[\w-]{22}$/.test(v.channelId) &&
      [v.title, v.channel, v.artist, v.date].every((x) => typeof x === 'string'),
  ).map(v => {
    const profile = value.profiles?.[v.channelId]
    if (!profile) return v
    const image = typeof profile.image === 'string' && /^https:\/\/(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|ggpht\.com|ytimg\.com)\//i.test(profile.image) ? profile.image : undefined
    return { ...v, artistImage: image, artistDescription: typeof profile.description === 'string' ? profile.description.slice(0, 1000) : undefined }
  })
}
let pending: Promise<Video[]> | undefined
let requested = 0
export function loadIndex() {
  if (Date.now() - requested > 3600000) {
    pending = undefined
    requested = Date.now()
  }
  const fetchRows = async (url: string, timeout: number) => {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeout),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw Error('Índice no disponible')
    return parseIndex(await response.json())
  }
  const local = () => fetchRows(import.meta.env.BASE_URL + 'youtube.json', 8000)
  if (!pending)
    pending = (
      location.hostname === 'juanjogamero.github.io'
        ? fetchRows(
            'https://raw.githubusercontent.com/juanjogamero/wave-music/youtube-data/youtube.json',
            10000,
          ).catch(local)
        : local()
    ).catch((err) => {
      pending = undefined
      throw err
    })
  return pending
}

/** Display artist names without the platform's auto-generated channel suffix. */
export const artistLabel = (name: string) => name.replace(/\s*[-–—]\s*Topic\s*$/i, '').trim()
const topic = (v: Video) => /\s[-–—]\s*Topic\s*$/i.test(v.channel || v.artist)
export const alternateVersion = (v: Video) => variant(v) || /\b(bass boosted|instrumental|karaoke|cover|reaction|reaccion|lyrics|letra|nightcore|8d|sped up|slowed|acapella|tutorial|en vivo|live|directo)\b/i.test(norm(v.title))
export function songLabel(v: Video) {
  const title=v.title.replace(/\s*[([](?:official (?:music )?(?:video|audio)|video oficial|audio oficial|visualizer|lyric video)[)\]]\s*$/i,'').trim()
  const parts=title.split(/\s+[-–—]\s+/)
  if(parts.length>1&&norm(parts[0])===norm(artistLabel(v.artist)))return parts.slice(1).join(' - ')
  return title
}
/** Rank exact artist and recording-like matches ahead of coincidental word matches. */
export function rankMusic(items: Video[], query: string, versions = false) {
  const q=norm(artistLabel(query)), words=q.split(' ').filter(Boolean)
  const score=(v:Video)=>{
    const a=norm(artistLabel(v.artist)), t=norm(songLabel(v)), channel=norm(artistLabel(v.channel))
    const all=new Set((a+' '+t+' '+channel).split(' '))
    if(words.length&&!words.every(w=>all.has(w)))return Number.NEGATIVE_INFINITY
    const exactArtist=a===q||channel===q
    const exactTitle=t===q
    const combined=t+' '+a
    const exactCombined=words.length>0&&combined.split(' ').length===words.length&&words.every(w=>combined.split(' ').includes(w))
    return (exactArtist?1000:0)+(exactCombined?400:0)+(exactTitle?220:0)+(t.includes(q)&&q?30:0)+(topic(v)?80:0)+(/\b(audio oficial|official audio)\b/i.test(v.title)?40:0)+(v.embeddable===true?10:0)-(alternateVersion(v)?150:0)
  }
  const unique=new Map<string,Video>()
  for(const v of items){
    if(!isVideo(v.id)||!v.channelId||v.embeddable===false||(!versions&&alternateVersion(v)))continue
    if(/\b(teaser|trailer|entrevista|behind the scenes|making of|vlog|shorts|ya disponible)\b/i.test(v.title))continue
    if(v.music!==true&&!/\s[-–—]\s|\b(official audio|audio oficial|video oficial|official video|visualizer|lyric video)\b/i.test(v.title))continue
    const n=score(v)
    if(!Number.isFinite(n))continue
    const k=versions?v.id:norm(artistLabel(v.artist))+'|'+norm(songLabel(v))
    const previous=unique.get(k)
    if(!previous||n>score(previous))unique.set(k,v)
  }
  const sorted=[...unique.values()].sort((a,b)=>score(b)-score(a)||b.date.localeCompare(a.date))
  if(q&&sorted.some(v=>norm(artistLabel(v.artist))===q||norm(artistLabel(v.channel))===q))return sorted.filter(v=>norm(artistLabel(v.artist))===q||norm(artistLabel(v.channel))===q||norm(songLabel(v))===q)
  return sorted
}
