import { equivalent, norm } from './identity.ts'
import { ready } from './discover.ts'
import type { Track } from './model.ts'

const variants =
  /\b(remix(?:es)?|rmx|bootleg|mash ?up|rework|edit|flip|sped up|slowed|nightcore|cover|karaoke|instrumental|mix|hype intro|break intro|dj intro)\b/
export const asksVersion = (text: string) => variants.test(norm(text))
export function isVersion(t: Pick<Track, 'title' | 'version'>) {
  return t.version === 'remix' || asksVersion(t.title)
}
export function audioResults(xs: Track[], query: string, versions: boolean, knownArtist = false) {
  const q = norm(query)
  const score = (t: Track) =>
    Number(norm(t.artist) === q) * 8 +
    Number(norm(t.title) === q) * 6 +
    Number(!!t.verified) * 2 +
    Number(!isVersion(t))
  const result: Track[] = []
  const ids = new Set<string>()
  for (const t of xs) {
    if (!ready(t) || ids.has(t.id) || !t.seconds || t.seconds < 1) continue
    const author = norm(t.artist)
    const words = norm([author, t.title, t.genre, t.album].join(' '))
    if (
      q &&
      !q.split(' ').every((w) => words.includes(w)) &&
      !words.replaceAll(' ', '').includes(q.replaceAll(' ', ''))
    )
      continue
    if (!versions && (isVersion(t) || (knownArtist && !(' ' + author + ' ').includes(' ' + q + ' '))))
      continue
    if (t.isrc && result.some((x) => equivalent(x, t))) continue
    ids.add(t.id)
    result.push(t)
  }
  return result.sort((a, b) => score(b) - score(a))
}
export type Reference = {
  id: string | number
  title: string
  artist: string
  url: string
  album?: string
  explicit?: boolean
}
