// Public MusicBrainz metadata. Never use as a Spotify clone or imply playable audio.
export type Kind = 'recording' | 'artist' | 'release-group'
export type Entry = { id: string; kind: Kind; title: string; artist: string; artistId?: string; album?: string; cover?: string; fallbackCover?: string; date?: string; type?: string; ms?: number; isrc?: string }
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
export const cover = (id: unknown, kind: 'release'|'release-group' = 'release-group') => validId(id) ? 'https://coverartarchive.org/' + kind + '/' + id + '/front-250' : undefined
const credits = (x: any) => Array.isArray(x?.['artist-credit']) ? x['artist-credit'].map((a: any) => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join('') : ''
export function mapEntry(x: any, kind: Kind): Entry | undefined {
  if (!validId(x?.id)) return
  const title = kind === 'artist' ? x.name : x.title
  if (typeof title !== 'string' || !title.trim()) return
  const releases = Array.isArray(x.releases) ? x.releases : []
  const release = releases.find((a:any) => a.status === 'Official' && a.country === 'ES') || releases.find((a:any) => a.status === 'Official') || releases[0]
  const artistId = x['artist-credit']?.[0]?.artist?.id
  return {id:x.id, kind, title, artist:credits(x), artistId:validId(artistId)?artistId:undefined,
    album:typeof release?.title === 'string'?release.title:undefined,
    cover:kind==='release-group'?cover(x.id):kind==='recording'?(cover(release?.['release-group']?.id)||cover(release?.id,'release')):undefined,
    fallbackCover:kind==='recording'?cover(release?.id,'release'):undefined,
    date:x['first-release-date'] || undefined, type:kind==='release-group'?x['primary-type']:x.disambiguation,
    ms:typeof x.length==='number' ? x.length : undefined, isrc:typeof x.isrcs?.[0]==='string'?x.isrcs[0]:undefined}
}
let last = 0, blockedUntil = 0
let queue: Promise<unknown> = Promise.resolve()
const cache = new Map<string,{until:number; data:any}>()
export async function mb(path: string, params: Record<string,string>, signal: AbortSignal) {
  const url = 'https://musicbrainz.org/ws/2/' + path + '?' + new URLSearchParams({...params,fmt:'json'})
  const result = queue.catch(()=>{}).then(async()=>{
    signal.throwIfAborted()
    const hit = cache.get(url)
    if(hit && hit.until > Date.now()) return hit.data
    if(Date.now() < blockedUntil) throw Error('MusicBrainz está limitando consultas temporalmente.')
    const wait = Math.max(0,last+1150-Date.now())
    if(wait) await new Promise(resolve=>setTimeout(resolve,wait))
    signal.throwIfAborted()
    last=Date.now()
    const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'})
    if(!response.ok) {
      if(response.status===429 || response.status===503) blockedUntil=Date.now()+Math.max(60,Number(response.headers.get('Retry-After'))||0,(Date.parse(response.headers.get('Retry-After')||'')-Date.now())/1000||0)*1000
      throw Error('MusicBrainz: HTTP '+response.status)
    }
    const data=await response.json()
    if(cache.size>=80) cache.delete(cache.keys().next().value!)
    cache.set(url,{until:Date.now()+300000,data})
    return data
  })
  queue=result.catch(()=>{})
  return result
}
export const pageSize = 20
export async function searchOpen(q:string,kind:Kind,offset:number,signal:AbortSignal) {
  // Escape Lucene operators: plain user text, not an arbitrary query expression.
  const escaped=q.trim().slice(0,120).replace(/[+\-!(){}\[\]^"~*?:\\/]|&&|\|\|/g, m=>'\\'+m)
  const field=kind==='recording'?'recording':kind==='release-group'?'releasegroup':'artist'
  const words=escaped.split(/\s+/).slice(0,12)
  const expression=kind==='artist' ? words.map(w=>'(artist:"'+w+'" OR alias:"'+w+'")').join(' AND ') :
    '('+words.map(w=>'('+field+':"'+w+'" OR artist:"'+w+'")').join(' AND ')+') OR '+field+':"'+escaped+'"^4'
  const data=await mb(kind,{query:expression,limit:String(pageSize),offset:String(offset)},signal)
  const raw=data[kind+'s']
  if(!Array.isArray(raw)) throw Error('Respuesta inesperada de MusicBrainz')
  return {rows:raw.map((x:any)=>mapEntry(x,kind)).filter(Boolean) as Entry[],next:offset+raw.length,more:raw.length>0&&offset+raw.length<Number(data.count)}
}
export async function artistReleases(id:string,offset:number,signal:AbortSignal) {
  if(!validId(id)) throw Error('Artista inválido')
  const data=await mb('release-group',{artist:id,inc:'artist-credits',limit:String(pageSize),offset:String(offset)},signal)
  const raw=data['release-groups']
  if(!Array.isArray(raw)) throw Error('Respuesta inesperada')
  return {rows:raw.map((x:any)=>mapEntry(x,'release-group')).filter(Boolean) as Entry[],next:offset+raw.length,more:raw.length>0&&offset+raw.length<Number(data['release-group-count'])}
}
export async function artistRecordings(id:string,offset:number,signal:AbortSignal) {
  if(!validId(id)) throw Error('Artista inválido')
  const data=await mb('recording',{query:'arid:'+id,limit:String(pageSize),offset:String(offset)},signal)
  const raw=data.recordings
  if(!Array.isArray(raw)) throw Error('Respuesta inesperada')
  return {rows:raw.map((x:any)=>mapEntry(x,'recording')).filter(Boolean) as Entry[],next:offset+raw.length,more:raw.length>0&&offset+raw.length<Number(data.count)}
}
export async function albumTracks(id:string,signal:AbortSignal) {
  if(!validId(id)) throw Error('Álbum inválido')
  const data=await mb('release',{ 'release-group':id,status:'official',limit:'10'},signal)
  const editions=Array.isArray(data.releases)?data.releases:[]
  const edition=editions.find((x:any)=>x.country==='ES') || editions[0]
  if(!validId(edition?.id)) return {rows:[] as Entry[],edition:''}
  const detail=await mb('release/'+edition.id,{inc:'recordings+artist-credits'},signal)
  const rows=(detail.media||[]).flatMap((m:any)=>(m.tracks||[]).map((t:any)=>mapEntry({...t.recording,title:t.title||t.recording?.title,length:t.length||t.recording?.length,'artist-credit':t['artist-credit']||t.recording?.['artist-credit']||detail['artist-credit'],releases:[{id:edition.id,title:detail.title,'release-group':{id}}]},'recording'))).filter(Boolean) as Entry[]
  return {rows,edition:edition.id}
}
