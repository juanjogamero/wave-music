import { norm } from './identity.ts'
import { variant, videoId, type Video } from './youtube.ts'
import { mb, validId, type Entry } from './openCatalog.ts'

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

export function linkedVideoIds(relations: unknown): string[] {
  if(!Array.isArray(relations))return []
  const ids=new Set<string>()
  for(const relation of relations){
    if(relation?.ended===true||relation?.['type-id']!=='7e41ef12-a124-4324-afdb-fdbae687a89c'||typeof relation?.url?.resource!=='string')continue
    const id=videoId(relation.url.resource)
    if(id)ids.add(id)
  }
  return [...ids]
}
export async function linkedCatalogAudio(entry: Entry, signal: AbortSignal): Promise<Video|undefined> {
  if(entry.kind!=='recording'||!validId(entry.id))return
  const data=await mb('recording/'+entry.id,{inc:'url-rels'},signal)
  const ids=linkedVideoIds(data.relations)
  if(ids.length!==1)return
  return {id:ids[0],title:entry.title,artist:entry.artist,channel:'YouTube',channelId:'',date:entry.date||'',music:true}
}
