import type { Track } from './model.ts'
import { norm } from './identity.ts'
import { ready } from './discover.ts'
import { isVersion } from './unified.ts'
import { artistLabel, songLabel, alternateVersion, type Video } from './youtube.ts'

// YouTube does not provide an ISRC here. Exact text matches are candidates,
// never proof of recording identity; the user selects an explicitly named source.
export function nativeCandidates(video: Video, tracks: Track[], clean: boolean, blocks: string[]) {
  const artist = norm(artistLabel(video.artist)), title = norm(songLabel(video))
  if (!artist || !title || alternateVersion(video)) return []
  return [...new Map(tracks.filter(t =>
    (t.source === 'Jamendo' || t.source === 'Audius') &&
    ready(t) && Number.isFinite(t.seconds) && t.seconds >= 60 &&
    !isVersion(t) && norm(t.artist) === artist && norm(t.title) === title &&
    (!clean || t.explicit === false) &&
    !blocks.some(b => b === t.id || norm(b) === artist)
  ).map(t => [t.id,t])).values()]
}
