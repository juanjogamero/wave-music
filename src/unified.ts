import { equivalent, norm } from './identity.ts'
import { ready } from './discover.ts'
import type { Track } from './model.ts'

const variants =
  /\b(remix(?:es)?|rmx|bootleg|mash ?up|rework|edit|flip|sped up|slowed|nightcore|cover|karaoke|instrumental|mix|hype intro|break intro|dj intro)\b/
export const asksVersion = (text: string) => variants.test(norm(text))
export function isVersion(t: Pick<Track, 'title' | 'version'>) {
  return t.version === 'remix' || asksVersion(t.title)
}
// Match complete words rather than arbitrary substrings (Yan != Yang, Block != blockchain).
export function nameMatches(value: string, query: string) {
  const name = norm(value), q = norm(query)
  return !q || (' ' + name + ' ').includes(' ' + q + ' ') ||
    name.replaceAll(' ', '') === q.replaceAll(' ', '')
}
export function searchMatches(query: string, fields: string[]) {
  const q = norm(query)
  if (!q) return true
  if (fields.some((f) => nameMatches(f, q))) return true
  const tokens = new Set(norm(fields.join(' ')).split(' '))
  return q.split(' ').every((word) => tokens.has(word))
}
export function audioResults(xs: Track[], query: string, versions: boolean, knownArtist = false) {
  const q = norm(query)
  const score = (t: Track) =>
    Number(!!q && norm(t.artist) === q) * 30 +
    Number(!!q && norm(t.title) === q) * 25 +
    Number(!!q && nameMatches(t.artist, q)) * 12 +
    Number(!!q && nameMatches(t.title, q)) * 8 +
    Number(!!t.verified) * 2 +
    Number(!isVersion(t))
  const result: Track[] = []
  const ids = new Set<string>()
  for (const t of xs) {
    if (!ready(t) || ids.has(t.id) || !t.seconds || t.seconds < 1) continue
    if (/\bpodcasts?\b/i.test(t.genre) && !/\bpodcasts?\b/.test(q)) continue
    // Genre can match on its own, but cannot supply stray words to a song/artist match.
    if (q && !searchMatches(q, [t.artist, t.title, t.album || '']) && norm(t.genre || '') !== q)
      continue
    if (knownArtist && !nameMatches(t.artist, q)) continue
    if (!versions && isVersion(t)) continue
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
  artistUrl?: string
  albumUrl?: string
  artistId?: string | number
  albumId?: string | number
}
