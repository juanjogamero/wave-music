import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { z } from 'zod'
import { openTrack, jamendo } from '../src/openmusic.ts'
import { searchMatches, nameMatches } from '../src/unified.ts'
import type { Track } from '../src/model.ts'
import type { PlaybackProvider } from '../src/audius.ts'
import type { SearchAdapter } from '../src/wave-catalog.ts'

const run=promisify(execFile)
const manifest=z.array(z.object({
  approved:z.literal(true),
  rights:z.string().trim().min(1).max(500),
  expiresAt:z.string().datetime(),
  territories:z.array(z.string().regex(/^[A-Z]{2}$/)).min(1).max(250),
  // Exact Openverse recording object, reviewed by the operator.
  recording:z.unknown(),
})).max(5000)

let running=0
async function probe(url:string) {
  // Not an arbitrary URL downloader. Only the original public MP3 endpoint
  // published for the already validated CC BY/CC0 Jamendo recording.
  const u=new URL(url)
  if(u.protocol!=='https:'||u.host!=='prod-1.storage.jamendo.com'||u.username||u.password||
    u.pathname!=='/'||u.hash||!/^\d+$/.test(u.searchParams.get('trackid')||'')||
    u.searchParams.get('format')!=='mp32'||[...u.searchParams.keys()].length!==2)return false
  if(running>=2)return false
  running++
  try {
    const {stdout}=await run(process.env.WAVE_YTDLP_BIN||'yt-dlp',[
      '--ignore-config','--no-plugin-dirs','--no-cache-dir','--use-extractors','generic',
      '--no-playlist','--simulate','--skip-download','--dump-single-json',
      '--no-warnings','--socket-timeout','8','--retries','0','--extractor-retries','0','--',u.href,
    ],{
      shell:false,timeout:18000,maxBuffer:256*1024,
      env:{PATH:process.env.PATH||'/usr/bin:/bin',LANG:'C.UTF-8',YTDLP_NO_PLUGINS:'1'},
    })
    const info=JSON.parse(stdout)
    // Never use an extracted alternate URL, playlist, credential or DRM format.
    return info.extractor_key==='Generic' && !info.entries && !info.has_drm &&
      (info._type===undefined||info._type==='video') && info.ext==='mp3' &&
      typeof info.url==='string' && info.url.startsWith('https://')
  }catch{return false}
  finally{running--}
}
type Verify=(track:Track)=>Promise<string[]>
export function makeAuthorizedYtdlp(raw:unknown, inspect:(url:string)=>Promise<boolean>=probe,
  verify:Verify=t=>jamendo.resolve({...t,id:'jamendo-'+t.ref}),now=()=>Date.now()) {
  const entries=new Map<string,{track:Track;expires:number;territories:string[];rights:string}>()
  for(const entry of manifest.parse(raw)){
    const row=openTrack(entry.recording)
    if(!row)throw Error('Grabación no admitida en el registro yt-dlp')
    const t={...row.track,id:createHash('sha256').update('jamendo|'+row.track.ref).digest('hex').slice(0,32)}
    if(entries.has(t.id))throw Error('Grabación duplicada en registro yt-dlp')
    entries.set(t.id,{track:t,expires:Date.parse(entry.expiresAt),territories:entry.territories,rights:entry.rights})
  }
  const active=()=>[...entries.values()].filter(e=>e.expires>now()&&e.territories.includes('ES'))
  const tracks=()=>active().map(e=>({...e.track}))
  const enabled=()=>active().length>0
  const adapter:SearchAdapter={name:'Jamendo',async search(term,offset){
    const matched=tracks().filter(t=>searchMatches(term,[t.artist,t.title,t.album||'']))
    const artists=[...new Map(matched.filter(t=>nameMatches(t.artist,term)).map(t=>[t.artistId,{id:t.artistId,name:t.artist,source:'Jamendo' as const}])).values()]
    return {tracks:matched.slice(offset,offset+24),artists:artists.slice(offset,offset+24),more:matched.length>offset+24||artists.length>offset+24}
  }}
  const playback:PlaybackProvider={name:'Jamendo',async resolve(t){
    const e=entries.get(t.id)
    if(!e||!e.territories.includes('ES')||e.expires<=now()||t.source!=='Jamendo'||
      t.ref!==e.track.ref||t.title!==e.track.title||t.artist!==e.track.artist||
      t.artistId!==e.track.artistId||t.seconds!==e.track.seconds||t.licenseUrl!==e.track.licenseUrl)return []
    const urls=await verify(e.track)
    if(urls.length!==1||!await inspect(urls[0]))return []
    // Re-check expiry after asynchronous work. Return only the provider URL.
    return e.expires>now()?urls:[]
  }}
  return {enabled,adapter,playback,artistTracks:(id:string)=>tracks().filter(t=>t.artistId===id)}
}
export function loadAuthorizedYtdlp(file=process.env.WAVE_YTDLP_REGISTRY){
  if(!file)return makeAuthorizedYtdlp([])
  if(statSync(file).size>5*1024*1024)throw Error('Registro yt-dlp demasiado grande')
  return makeAuthorizedYtdlp(JSON.parse(readFileSync(file,'utf8')))
}
