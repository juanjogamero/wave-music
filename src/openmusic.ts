import { remote, type PlaybackProvider } from './audius.ts'
import type { Track } from './model.ts'
import { norm } from './identity.ts'

const base='https://api.openverse.org/v1/audio/'
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const text=(v:unknown):v is string=>typeof v==='string' && v.trim().length>0 && v.length<=300
function url(v:unknown,hosts:string[]):URL|null {
  try {
    if(typeof v!=='string')return null
    const u=new URL(v)
    return u.protocol==='https:' && !u.port && !u.username && !u.password && hosts.includes(u.hostname)?u:null
  } catch {return null}
}
function license(v:any) {
  const u=url(v.license_url,['creativecommons.org'])
  if(!u||u.search||u.hash)return null
  if(v.license==='by' && /^\/licenses\/by\/(?:1\.0|2\.0|2\.5|3\.0|4\.0)\/$/.test(u.pathname))return u.href
  if(v.license==='cc0' && u.pathname==='/publicdomain/zero/1.0/')return u.href
  return null
}
// Openverse indexes the source's explicitly licensed recordings. Never derive
// a stream URL or bypass an access check. Only accept the published direct URL
// for the same Jamendo recording. Index metadata is not proof of ownership.
export function openTrack(v:any): {track:Track;audio:string}|null {
  if(!v || typeof v.id!=='string'||!uuid.test(v.id)||v.provider!=='jamendo'||v.source!=='jamendo'||
      v.category!=='music'||!text(v.title)||!text(v.creator)||v.mature!==false||
      typeof v.duration!=='number'||!Number.isFinite(v.duration)||v.duration<60000||v.duration>3600000)return null
  const rights=license(v)
  const link=url(v.foreign_landing_url,['www.jamendo.com','jamendo.com'])
  const artist=url(v.creator_url,['www.jamendo.com','jamendo.com'])
  const media=url(v.url,['prod-1.storage.jamendo.com'])
  const id=link?.pathname.match(/^\/track\/(\d+)(?:\/[^/]+)?\/?$/)?.[1]
  const artistId=artist?.pathname.match(/^\/artist\/(\d+)(?:\/[^/]+)?\/?$/)?.[1]
  if(!rights||!id||!artistId||!media||media.pathname!=='/'||media.hash||
    media.searchParams.get('trackid')!==id||media.searchParams.get('format')!=='mp32'||
    [...media.searchParams.keys()].some(k=>!['trackid','format'].includes(k))||
    [...media.searchParams.keys()].length!==2)return null
  const album=text(v.audio_set?.title)?v.audio_set.title:undefined
  return {track:{
    id:'jamendo-'+v.id,ref:v.id,artistId,source:'Jamendo',title:v.title.trim(),artist:v.creator.trim(),
    album,seconds:Math.round(v.duration/1000),genre:Array.isArray(v.genres)?v.genres.filter(text).slice(0,2).join(' · '):'',
    date:'',year:0,version:'as-listed',status:'detected',free:true,territory:'Licencia abierta declarada',
    licenseUrl:rights,link:link!.href,
  },audio:media.href}
}
export async function searchOpenMusic(term:string,offset=0,creatorOnly=false) {
  // Openverse anonymous requests accept at most 20 results per page.
  // The federated offset remains a page index in steps of 24.
  const params=new URLSearchParams({format:'json',source:'jamendo',category:'music',license:'by,cc0',
    page_size:'20',page:String(Math.floor(offset/24)+1),[creatorOnly?'creator':'q']:term})
  const data=await remote('Openverse',base+'?'+params,300000)
  if(!Array.isArray(data.results))throw Error('Respuesta de catálogo no válida')
  const rows=data.results.map(openTrack).filter((x:any)=>!!x) as {track:Track;audio:string}[]
  return {tracks:rows.map(x=>x.track),more:Number(data.page)<Number(data.page_count)}
}
export const jamendo: PlaybackProvider={
  name:'Jamendo',
  async resolve(t) {
    if(t.source!=='Jamendo'||!uuid.test(t.ref)||t.id!=='jamendo-'+t.ref)return []
    const row=openTrack(await remote('Openverse',base+t.ref+'/?format=json',0))
    if(!row||row.track.id!==t.id||row.track.artistId!==t.artistId||norm(row.track.artist)!==norm(t.artist)||
      norm(row.track.title)!==norm(t.title)||Math.abs(row.track.seconds-t.seconds)>2||row.track.licenseUrl!==t.licenseUrl)return []
    return [row.audio]
  },
}
