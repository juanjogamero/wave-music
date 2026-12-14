import { useEffect, useRef, useState } from 'react'
import { api, personal } from './client.ts'
import { activeLine, type Lyrics } from './lyrics.ts'
import { Modal } from './ui.tsx'
import type { Track } from './model.ts'

export function LyricsPanel({track,progress,seek,playing,toggle,close}:{track:Track;progress:number;seek:(n:number)=>void;playing:boolean;toggle:()=>void;close:()=>void}) {
  const [result,setResult]=useState<Lyrics|null>(null)
  const [fault,setFault]=useState(false)
  const [large,setLarge]=useState(false)
  const [wide,setWide]=useState(false)
  const [offset,setOffset]=useState(0)
  const current=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    let active=true
    setResult(null);setFault(false);setOffset(0)
    if(personal) setResult({status:'unavailable'})
    else api<Lyrics>('v1/recordings/'+encodeURIComponent(track.id)+'/lyrics')
      .then(x=>{if(active)setResult(x)})
      .catch(()=>{if(active)setFault(true)})
    return ()=>{active=false}
  },[track.id])
  const index=result?.status==='available'?activeLine(result.lines,progress+offset):-1
  useEffect(()=>{current.current?.scrollIntoView({block:'nearest',behavior:'instant'})},[index])
  return <Modal title="WAVE Lyrics · Karaoke" close={close} className={wide?"lyricsWide":"lyricsPanel"}>
    <h3>{track.title}</h3><p>{track.artist}</p>
    <div className="line"><button className="btn" onClick={toggle}>{playing?'Pausar música':'Reproducir música'}</button>
      <button className="btn" aria-pressed={wide} onClick={()=>setWide(!wide)}>{wide?'Reducir vista':'Pantalla completa'}</button></div>
    {fault?<p role="alert">No se han podido consultar las letras. La música puede continuar.</p>:
      !result?<p>Consultando letras autorizadas…</p>:
      result.status==='unavailable'?<p>Letra autorizada no disponible para esta grabación. No se genera una letra sustitutiva.</p>:
      <>
        <div className="line">
          <button className="btn" aria-pressed={large} onClick={()=>setLarge(!large)}>{large?'Texto normal':'Texto grande'}</button>
          <label>Ajuste de letra <input type="range" min="-5" max="5" step=".25" value={offset}
            onChange={e=>setOffset(Number(e.target.value))}/> {offset.toFixed(2)} s</label>
        </div>
        <div aria-label="Letras sincronizadas" style={{maxHeight:'52vh',overflowY:'auto',display:'grid',gap:12,padding:'12px 0'}}>
          {result.lines.map((l,i)=><button type="button" key={l.at} ref={i===index?current:undefined}
            aria-current={i===index?'true':undefined} onClick={()=>seek(Math.max(0,l.at-offset))}
            style={{textAlign:'left',fontSize:large?'1.65rem':'1.15rem',fontWeight:i===index?700:400,
              color:i===index?'var(--accent, #46e79b)':'inherit',padding:'8px 0'}}>
            {l.words && i===index ? l.words.map((w,j)=><span key={w.at} style={{opacity:j<=activeLine(l.words!,progress+offset)?1:.5}}>{w.text}{' '}</span>) : l.text}</button>)}
        </div>
        <p className="subtle">{result.attribution} · {result.language} · {result.rights}</p>
      </>}
  </Modal>
}
