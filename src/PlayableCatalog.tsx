import { useEffect, useState } from 'react'
import { api, personal } from './client.ts'
import { useWave } from './context.ts'
import { useDevice } from './device.ts'
import { audioResults } from './unified.ts'
import { Rows } from './Music.tsx'
import type { Track } from './model.ts'

export function PlayableCatalog({query,versions}:{query:string;versions:boolean}){
  const {s}=useWave(), device=useDevice()
  const [tracks,setTracks]=useState<Track[]>([])
  const [page,setPage]=useState(0),[more,setMore]=useState(false)
  const [busy,setBusy]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0)
  useEffect(()=>{
    let active=true
    setBusy(true);setError('')
    if(!page){setTracks([]);setMore(false)}
    const timer=setTimeout(async()=>{
      const results=await Promise.allSettled([
        s.available.audius?api<{tracks:Track[]}>('catalog?'+new URLSearchParams({q:query,offset:String(page*24),full:'1'})):Promise.resolve({tracks:[]}),
        personal?api<{id:string}[]>('releases?compact=1&'+new URLSearchParams({q:query,page:String(page)})).then(async items=>{
          const albums=await Promise.allSettled(items.slice(0,4).map(x=>api<{tracks:Track[]}>('archive/'+encodeURIComponent(x.id))))
          if(albums.length&&albums.every(x=>x.status==='rejected'))throw Error('Archive no responde')
          return {tracks:albums.flatMap(x=>x.status==='fulfilled'?x.value.tracks:[]),more:items.length>=4}
        }):Promise.resolve({tracks:[],more:false}),
      ])
      if(!active)return
      const found=results.flatMap(x=>x.status==='fulfilled'?x.value.tracks:[])
      setTracks(prev=>page?[...new Map([...prev,...found].map(x=>[x.id,x])).values()]:found)
      const [a,b]=results
      setMore((a.status==='fulfilled'&&a.value.tracks.length>=20)||(b.status==='fulfilled'&&b.value.more))
      if(results.some(x=>x.status==='rejected'))setError('Una fuente de audio no ha respondido. Puedes reintentar sin perder los resultados disponibles.')
      setBusy(false)
    },900)
    return()=>{active=false;clearTimeout(timer)}
  },[query,page,retry,s.available.audius])
  const visible=audioResults(tracks,query,versions).filter(t=>(device.explicit||!t.explicit)&&!s.prefs.blocks.includes(t.id)&&!s.prefs.blocks.includes(t.artist))
  return <section className="waveOpenCatalog" aria-label="Audio disponible en WAVE">
    <div className="line"><h2>Escuchar en WAVE</h2><small>Audius · Música abierta</small></div>
    {visible.length>0&&<Rows tracks={visible} small/>}
    {busy&&<p role="status">Buscando audio disponible…</p>}
    {error&&<p role="status">{error} <button className="btn" onClick={()=>setRetry(x=>x+1)}>Reintentar audio</button></p>}
    {!busy&&!error&&!visible.length&&<p className="waveOpenNote">No se han encontrado pistas reproducibles en estas fuentes. Las fichas del catálogo no garantizan audio.</p>}
    {more&&<button className="btn" disabled={busy} onClick={()=>setPage(x=>x+1)}>Más pistas de audio</button>}
  </section>
}
