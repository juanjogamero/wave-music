import { useState } from 'react'
import { api } from './client.ts'
import { artistLabel, songLabel, rankMusic, isVideo, type Video } from './youtube.ts'
import { norm } from './identity.ts'
import { nameMatches } from './unified.ts'
import channels from '../scripts/channels.json'

export function YouTubeDiscovery({ query, enabled, clean, blocks, versions }: {
  query:string; enabled:boolean; clean:boolean; blocks:string[]; versions:boolean
}) {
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
  if(term.length<2||term.length>120)return null
  return <section className="referenceList stack" aria-label="Catálogo de YouTube">
    <h2>Catálogo de YouTube</h2>
    <p className="subtle">Resultados de YouTube, separados del audio disponible en WAVE. Las fichas no incluyen reproducción de audio nativo.</p>
    {clean?<p className="subtle">No se muestran fichas sin clasificación de contenido con el filtro limpio activo.</p>:!enabled?<p role="status">La fuente YouTube está desactivada en el servidor.</p>:<>
      <button className="btn" disabled={status==='busy'} onClick={()=>void search()}>{status==='busy'?'Consultando YouTube…':'Buscar en YouTube'}</button>
      {status==='error'&&<p role="status">{error}</p>}
      {status==='ready'&&!visible.length&&<p role="status">No se han encontrado fichas musicales que coincidan.</p>}
      {visible.map(v=><a className="recordLink" key={v.id} href={'https://www.youtube.com/watch?v='+v.id} target="_blank" rel="noreferrer"><span><b>{songLabel(v)}</b><small>{artistLabel(v.artist)} · {v.channel}</small></span><small>Ficha en YouTube ↗</small></a>)}
      {next&&<button className="btn" disabled={status==='busy'} onClick={()=>void search(true)}>Más fichas de YouTube</button>}
    </>}
  </section>
}
