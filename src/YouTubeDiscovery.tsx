import { useEffect, useRef, useState } from 'react'
import { useWave } from './context.ts'
import type { Track } from './model.ts'
import { nativeCandidates } from './native-matching.ts'
import { time } from './client.ts'
import { api } from './client.ts'
import { artistLabel, songLabel, rankMusic, isVideo, type Video } from './youtube.ts'
import { norm } from './identity.ts'
import { nameMatches } from './unified.ts'
import channels from '../scripts/channels.json'

export function YouTubeDiscovery({ query, enabled, clean, blocks, versions }: {
  query:string; enabled:boolean; clean:boolean; blocks:string[]; versions:boolean
}) {
  const { p } = useWave()
  const [matches,setMatches]=useState<Record<string,{status:'busy'|'ready'|'error';tracks:Track[]}>>({})
  const pending=useRef(new Set<string>())
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  const [rows,setRows]=useState<Video[]>([])
  const [next,setNext]=useState('')
  const [status,setStatus]=useState<'idle'|'busy'|'ready'|'error'>('idle')
  const [error,setError]=useState('')
  const term=query.replace(/^\s*(?:canciones|temas|discograf[ií]a|m[uú]sica)\s+de\s+/i,'').trim()
  const exactArtist=['Yan Block','JC Reyes','Quevedo','Estopa',...Object.keys(channels)].some(n=>norm(n)===norm(term))
  const visible=rankMusic(rows,term,versions).filter(v=>
    (!exactArtist || nameMatches(artistLabel(v.artist),term) || nameMatches(artistLabel(v.channel),term)) &&
    !blocks.some(b=>norm(b)===norm(artistLabel(v.artist)) || norm(b)===norm(artistLabel(v.channel))))
  async function search(more=false) {
    if(status==='busy'||!enabled||clean||term.length<2||term.length>120)return
    setStatus('busy');setError('')
    if(!more){setRows([]);setNext('')}
    try {
      const result=await api<{videos:Video[];nextPageToken?:string}>('catalog?'+new URLSearchParams({source:'YouTube',q:term,...(more&&next?{pageToken:next}:{})}))
      if(!Array.isArray(result.videos))throw Error('Respuesta de YouTube no válida')
      const safe=result.videos.filter(v=>v&&isVideo(v.id)&&v.music===true&&typeof v.channelId==='string'&&/^UC[\w-]{22}$/.test(v.channelId)&&[v.title,v.artist,v.channel,v.date].every(x=>typeof x==='string'))
      setRows(prev=>[...new Map([...(more?prev:[]),...safe].map(v=>[v.id,v])).values()])
      setNext(typeof result.nextPageToken==='string'&&/^[A-Za-z0-9_=-]{1,512}$/.test(result.nextPageToken)?result.nextPageToken:'')
      setStatus('ready')
    }catch(e){setStatus('error');setError((e as Error).message)}
  }
  async function findAudio(v:Video) {
    if(pending.current.has(v.id)||clean)return
    const q=(artistLabel(v.artist)+' '+songLabel(v)).trim()
    if(q.length<2||q.length>120){setMatches(prev=>({...prev,[v.id]:{status:'error',tracks:[]}}));return}
    pending.current.add(v.id)
    setMatches(prev=>({...prev,[v.id]:{status:'busy',tracks:[]}}))
    try{
      const result=await api<{tracks:Track[]}>('v1/search?'+new URLSearchParams({q,offset:'0'}))
      const tracks=nativeCandidates(v,result.tracks,clean,blocks)
      if(mounted.current)setMatches(prev=>({...prev,[v.id]:{status:'ready',tracks}}))
    }catch{if(mounted.current)setMatches(prev=>({...prev,[v.id]:{status:'error',tracks:[]}}))}
    finally{pending.current.delete(v.id)}
  }
  if(term.length<2||term.length>120)return null
  return <section className="referenceList stack" aria-label="Catálogo de YouTube">
    <h2>Catálogo de YouTube</h2>
    <p className="subtle">Identifica canciones en YouTube y busca audio en fuentes compatibles. Solo se reproduce en WAVE el audio disponible de esas fuentes.</p>
    {clean?<p className="subtle">No se muestran fichas sin clasificación de contenido con el filtro limpio activo.</p>:!enabled?<p role="status">La fuente YouTube está desactivada en el servidor.</p>:<>
      <button className="btn" disabled={status==='busy'} onClick={()=>void search()}>{status==='busy'?'Consultando YouTube…':'Buscar en YouTube'}</button>
      {status==='error'&&<p role="status">{error}</p>}
      {status==='ready'&&!visible.length&&<p role="status">No se han encontrado fichas musicales que coincidan.</p>}
      {visible.map(v=>{
        const match=matches[v.id], candidates=nativeCandidates(v,match?.tracks||[],clean,blocks)
        return <article className="stack" key={v.id}>
          <div className="recordLink"><span><b>{songLabel(v)}</b><small>{artistLabel(v.artist)} · YouTube</small></span><button className="btn" disabled={match?.status==='busy'} onClick={()=>void findAudio(v)}>{match?.status==='busy'?'Buscando audio…':'Buscar audio en WAVE'}</button></div>
          {match?.status==='error'&&<small role="status">No se pudo consultar el audio. Puedes reintentar.</small>}
          {match?.status==='ready'&&!candidates.length&&<small role="status">Sin coincidencia de audio autorizado.</small>}
          {candidates.length>0&&<small>Coincidencia de título y artista; no se ha verificado que sea la misma grabación.</small>}
          {candidates.map(t=><div className="recordLink" key={t.id}><span><b>{t.title}</b><small>{t.artist} · {t.source} · {time(t.seconds)}</small></span><button className="btn" onClick={()=>void p.start(t,candidates)}>Reproducir en WAVE</button></div>)}
        </article>
      })}
      {next&&<button className="btn" disabled={status==='busy'} onClick={()=>void search(true)}>Más fichas de YouTube</button>}
    </>}
  </section>
}
