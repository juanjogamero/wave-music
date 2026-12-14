import type { Rule, State, Track, Friend } from './model.ts'
import { norm } from './identity.ts'
export const ready = (t: Track) => t?.free && t.status !== 'unavailable'
export function parse(q: string) {
  const s = norm(q),
    rule: Rule = {}
  const years = s.match(/\b(?:19|20)\d\d\b/g)
  if (years) {
    rule.from = Number(years[0])
    rule.to = Number(years[1] || years[0])
  }
  const bpm = s.match(/(\d{2,3}) bpm/)
  if (bpm) {
    if (s.includes('menos')) rule.max = +bpm[1] - 1
    else rule.min = +bpm[1] + (s.includes('mas') ? 1 : 0)
  }
  if (s.includes('entrenar') || s.includes('sin canciones lentas')) rule.min = rule.min || 115
  if (s.includes('remix')) rule.remix = true
  const keyword = [
    'reggaeton',
    'techno',
    'house',
    'pop',
    'hip hop',
    'electronic',
    'flamenco',
    'rock',
    'latin',
  ].find((g) => s.includes(g))
  if (keyword) rule.genre = keyword
  return rule
}
export function filter(xs: Track[], r: Rule, s: State) {
  const recent = new Set(
    s.plays.filter((p) => Date.parse(p.played) > Date.now() - 30 * 86400000).map((p) => p.track),
  )
  return xs.filter(
    (t) =>
      (!r.genre || norm(t.genre + ' ' + t.title).includes(norm(r.genre))) &&
      (!r.artist || norm(t.artist).includes(norm(r.artist))) &&
      (!r.min || Number(t.bpm) >= r.min) &&
      (!r.max || Number(t.bpm) <= r.max) &&
      (!r.from || t.year >= r.from) &&
      (!r.to || (t.year > 0 && t.year <= r.to)) &&
      (!r.tag || norm(s.prefs.tags[t.id] || '').includes(norm(r.tag))) &&
      (!r.forgotten || (s.likes.includes(t.id) && !recent.has(t.id))) &&
      (!r.remix || /remix|edit|bootleg/i.test(t.title)),
  )
}
export function recommend(xs: Track[], s: State) {
  const p = s.prefs,
    mode = p.modes[p.mode],
    known = new Set(s.plays.filter((x) => x.mode === p.mode).map((x) => x.track))
  const genres = new Set([...p.interests, ...xs.filter((t) => known.has(t.id)).map((t) => t.genre)])
  const score = (t: Track) =>
    (known.has(t.id) ? 100 - p.discovery : p.discovery) +
    (genres.has(t.genre) ? 20 : 0) +
    (s.follows.some((f) => f.id === t.artistId) ? 20 : 0)
  return filter(
    xs.filter(
      (t) =>
        ready(t) &&
        !p.blocks.includes(t.id) &&
        !p.blocks.includes(t.artist) &&
        (!p.clean || t.explicit === false),
    ),
    { genre: mode.genre, min: mode.min },
    s,
  ).sort((a, b) => score(b) - score(a))
}
export function affinity(s: State, f: Friend) {
  const mine = s.tracks.filter((t) => s.likes.includes(t.id))
  const a = new Set(mine.flatMap((t) => [t.artist, t.genre]).filter(Boolean)),
    b = new Set([...(f.artists || []), ...(f.genres || [])])
  if (!a.size || !b.size) return null
  return Math.round((100 * [...a].filter((v) => b.has(v)).length) / new Set([...a, ...b]).size)
}
