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
type Index = { updated: number; items: Video[] }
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
  )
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
            3500,
          ).catch(local)
        : local()
    ).catch((err) => {
      pending = undefined
      throw err
    })
  return pending
}
