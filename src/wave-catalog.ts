import type { Track, Source } from './model.ts'
import { equivalent, norm } from './identity.ts'
import { nameMatches, searchMatches, isVersion } from './unified.ts'
export type ArtistRef = { id: string; name: string; art?: string; verified?: boolean; source: Source }
export type ReleaseRef = { id: string; name: string; artist: string; album: boolean; art?: string; source: Source }
export type CatalogBatch = { tracks: Track[]; artists?: ArtistRef[]; releases?: ReleaseRef[]; more?: boolean; partial?: boolean }
export type SearchAdapter = { name: Source; search: (term: string, offset: number) => Promise<CatalogBatch> }
export type RecordingGroup = { id: string; track: Track; alternatives: Track[]; availability: 'candidate' | 'metadata-only' }
export function groupRecordings(rows: Track[]): RecordingGroup[] {
  const groups: RecordingGroup[] = []
  const ordered = [...new Map(rows.map(t => [t.id, t])).values()].sort((a,b) => a.id.localeCompare(b.id))
  const candidate = (t: Track) => t.free && t.status !== 'unavailable' && t.seconds > 0
  for (const t of ordered) {
    // IDs remain provider-scoped until identity is proven. Never merge by title alone.
    const group = groups.find(g => g.alternatives.every(x => equivalent(x,t)))
    if (group) {
      group.alternatives.push(t)
      if (!candidate(group.track) && candidate(t)) group.track = t
      if (candidate(t)) group.availability = 'candidate'
    } else {
      groups.push({ id: t.id, track: t, alternatives: [t], availability: candidate(t) ? 'candidate' : 'metadata-only' })
    }
  }
  return groups
}
const baseTitle = (t: Track) => norm(t.title.replace(/\(.*?\)|\[.*?\]/g, ''))
// Una fila de YouTube que repite una canción ya listada por otro catálogo (con mejor portada y metadatos)
// es un duplicado: se descarta. La reproducción de la fila conservada busca igualmente el vídeo.
export function withoutYoutubeDuplicates(rows: Track[]) {
  const others = rows.filter(t => t.source !== 'YouTube')
  return rows.filter(t => t.source !== 'YouTube' || !others.some(o =>
    baseTitle(o) === baseTitle(t) && (nameMatches(o.artist, t.artist) || nameMatches(t.artist, o.artist)) &&
    Math.abs(o.seconds - t.seconds) <= 6 && isVersion(o) === isVersion(t)))
}
export async function searchCatalog(adapters: SearchAdapter[], term: string, offset = 0, clean = false, blocks: string[] = []) {
  const results = await Promise.allSettled(adapters.map(a => a.search(term, offset)))
  const batches = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : [])
  const allowed = (t: Track) => (!clean || t.explicit === false) && !blocks.includes(t.id) &&
    !blocks.some(b => norm(b) === norm(t.artist))
  const matches = withoutYoutubeDuplicates(batches.flatMap(b => b.tracks).filter(t => allowed(t) &&
    (searchMatches(term,[t.artist,t.title,t.album || '']) || norm(t.genre || '') === norm(term)) &&
    (!/\bpodcasts?\b/i.test(t.genre || '') || /\bpodcasts?\b/i.test(term))))
  const groups = groupRecordings(matches)
  const score = (t: Track) => 30 * Number(norm(t.artist) === norm(term)) +
    25 * Number(norm(t.title) === norm(term)) + 12 * Number(nameMatches(t.artist,term)) +
    8 * Number(nameMatches(t.title,term)) + 2 * Number(!!t.verified) + Number(!isVersion(t))
  groups.sort((a,b) => Number(b.availability === 'candidate') - Number(a.availability === 'candidate') ||
    score(b.track)-score(a.track) || a.id.localeCompare(b.id))
  const artists = [...new Map(batches.flatMap(b => b.artists || [])
    .filter(a => nameMatches(a.name,term) && !blocks.some(b => norm(b) === norm(a.name)))
    .map(a => [a.source + ':' + a.id,a])).values()]
  const releases = [...new Map(batches.flatMap(b => b.releases || [])
    .filter(a => searchMatches(term,[a.artist,a.name]) && !blocks.some(b => norm(b) === norm(a.artist)))
    .map(a => [a.source + ':' + a.id,a])).values()]
  return {
    tracks: groups.map(g => g.track), recordings: groups, artists, releases,
    more: batches.some(b => b.more),
    nextOffset: batches.some(b => b.more) ? offset + 24 : null,
    providers: results.map((r,i) => ({name:adapters[i].name,status:r.status === 'rejected' ? 'error' : r.value.partial ? 'partial' : 'ok'})),
    partial: results.some(r => r.status === 'rejected' || r.value.partial),
  }
}
