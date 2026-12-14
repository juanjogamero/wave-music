import { readFileSync, statSync } from 'node:fs'
import { z } from 'zod'
import type { Track } from '../src/model.ts'
import { validLines, type Lyrics } from '../src/lyrics.ts'
import { norm } from '../src/identity.ts'
const schema = z.array(z.object({
  source: z.enum(['Audius','Archive','MusicBrainz','SoundCloud']),
  ref: z.string().min(1).max(200),
  trackId: z.string().min(1).max(250),
  artist: z.string().min(1).max(300),
  title: z.string().min(1).max(300),
  version: z.string().min(1).max(200),
  isrc: z.string().max(20).optional(),
  territories: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1).max(250),
  language: z.string().min(2).max(20),
  attribution: z.string().trim().min(1).max(300),
  rights: z.string().trim().min(1).max(500),
  // Only an operator-reviewed, authorized manifest can opt in.
  approved: z.literal(true),
  expiresAt: z.string().datetime(),
  duration: z.number().positive().max(86400),
  lines: z.array(z.object({at:z.number(),text:z.string().max(500),words:z.array(z.object({at:z.number(),text:z.string().max(100)})).max(100).optional()})).min(1).max(1000),
})).max(5000)
export function makeLyricsRegistry(raw: unknown) {
  const entries = schema.parse(raw)
  const map = new Map<string, typeof entries[number]>()
  for (const e of entries) {
    if (!validLines(e.lines,e.duration)) throw Error('Tiempos de letras inválidos')
    const key = e.source + ':' + e.trackId + ':' + e.ref
    if (map.has(key)) throw Error('Letra duplicada')
    map.set(key,e)
  }
  return (track: Track, now = Date.now()): Lyrics => {
    const e = map.get(track.source + ':' + track.id + ':' + track.ref)
    if (!e || !e.territories.includes('ES') || Date.parse(e.expiresAt) <= now || Math.abs(track.seconds-e.duration)>2 ||
      norm(e.artist)!==norm(track.artist) || norm(e.title)!==norm(track.title) || e.version!==track.version ||
      (e.isrc || undefined)!==(track.isrc || undefined))
      return {status:'unavailable'}
    return {status:'available', language:e.language, attribution:e.attribution, rights:e.rights, lines:e.lines}
  }
}
export function loadLyricsRegistry(file = process.env.WAVE_AUTHORIZED_LYRICS_FILE) {
  if (!file) return makeLyricsRegistry([])
  if (statSync(file).size > 16 * 1024 * 1024) throw Error('Registro de letras demasiado grande')
  return makeLyricsRegistry(JSON.parse(readFileSync(file,'utf8')))
}
