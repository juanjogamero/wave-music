import { norm } from './identity.ts'
import { variant, type Video } from './youtube.ts'
import type { Entry } from './openCatalog.ts'

// Only unambiguous title + artist matches in the authorized publication index.
// This is a candidate, not an ISRC-confirmed recording.
export function findCatalogAudio(entry: Entry, rows: Video[]) {
  if(entry.kind!=='recording'||!entry.artist||!entry.title)return
  const artist=norm(entry.artist),title=norm(entry.title)
  if(!artist||!title)return
  const candidates=rows.filter(v=>{
    if(v.embeddable!==true||v.music!==true||variant(v)||norm(v.artist)!==artist)return false
    const cleaned=norm(v.title.replace(/\s*[([](?:official (?:music )?(?:video|audio)|video oficial|audio oficial|visualizer|lyric video)[)\]]\s*$/i,''))
    return cleaned===title||cleaned===artist+' '+title||cleaned===title+' '+artist
  })
  // Multiple versions may differ even if their display text is identical.
  return candidates.length===1?candidates[0]:undefined
}
