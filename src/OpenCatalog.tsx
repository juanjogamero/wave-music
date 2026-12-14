import { useEffect, useState } from 'react'
import { ArrowLeft, Disc3, ExternalLink, UserRound } from 'lucide-react'
import { linkedCatalogAudio } from './catalogAudio.ts'
import type { Video } from './youtube.ts'
import { type Entry, type Kind, searchOpen, artistReleases, artistRecordings, albumTracks, mb, validId } from './openCatalog.ts'

function LinkedAudio({entry,onPlay}:{entry:Entry;onPlay:(v:Video)=>void}){
  const [status,setStatus]=useState<'idle'|'busy'|'missing'|'error'>('idle')
  const [controller,setController]=useState<AbortController>()
  useEffect(()=>()=>controller?.abort(),[controller])
  async function check(){
    const c=new AbortController();setController(c);setStatus('busy')
    try{
      const video=await linkedCatalogAudio(entry,c.signal)
      if(c.signal.aborted)return
      if(video){setStatus('idle');onPlay(video)}
      else setStatus('missing')
    }catch{if(!c.signal.aborted)setStatus('error')}
  }
  return status==='missing'?<small className="waveOpenNote">Audio no disponible</small>:<button className="btn" disabled={status==='busy'} onClick={()=>void check()}>{status==='busy'?'Comprobando…':status==='error'?'Reintentar audio':'Comprobar audio'}</button>
}

function Artwork({ entry }: {entry:Entry}) {
  const [attempt,setAttempt]=useState(0)
  const covers=[...new Set([entry.cover,entry.fallbackCover].filter(Boolean))]
  return covers[attempt] ? <img className="art" src={covers[attempt]} alt={'Portada de '+entry.title} loading="lazy" referrerPolicy="no-referrer" onError={()=>setAttempt(n=>n+1)}/> : <span className="art noArt">{entry.kind==='artist'?<UserRound/>:<Disc3/>}</span>
}
const link=(e:Entry)=>'https://musicbrainz.org/'+e.kind+'/'+e.id
const duration=(ms?:number)=>ms?Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0'):''
export function OpenCatalog({query,tab,findAudio,playAudio,playLinked}:{query:string;tab:string;findAudio:(e:Entry)=>string|undefined;playAudio:(id:string)=>void;playLinked:(v:Video)=>void}) {
  const kind:Kind=tab==='Artistas'?'artist':tab==='Álbumes'?'release-group':'recording'
  const [detail,setDetail]=useState<Entry>()
  const [artistMode,setArtistMode]=useState<'albums'|'songs'>('albums')
  const [offset,setOffset]=useState(0)
  const [rows,setRows]=useState<Entry[]>([])
  const [next,setNext]=useState(0)
  const [more,setMore]=useState(false)
  const [busy,setBusy]=useState(true)
  const [error,setError]=useState('')
  const [retry,setRetry]=useState(0)
  const [edition,setEdition]=useState('')
  const [photo,setPhoto]=useState<{url:string;source:string;license:string;author:string}>()
  const [trail,setTrail]=useState<Entry[]>([])
  useEffect(()=>{
    const controller=new AbortController()
    setBusy(true);setError('')
    if(!offset){setRows([]);setMore(false);setEdition('')}
    const run=async()=>{
      try{
        if(detail?.kind==='release-group'){
          const result=await albumTracks(detail.id,controller.signal)
          if(!controller.signal.aborted){setRows(result.rows);setEdition(result.edition);setMore(false)}
        }else{
          const result=detail?.kind==='artist'?await (artistMode==='songs'?artistRecordings:artistReleases)(detail.id,offset,controller.signal):await searchOpen(query,kind,offset,controller.signal)
          if(!controller.signal.aborted){setRows(prev=>offset?[...new Map([...prev,...result.rows].map(x=>[x.id,x])).values()]:result.rows);setNext(result.next);setMore(result.more)}
        }
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'No se pudo consultar el catálogo')}
      finally{if(!controller.signal.aborted)setBusy(false)}
    }
    const timer=setTimeout(()=>void run(),offset||detail?0:850)
    return()=>{clearTimeout(timer);controller.abort()}
  },[query,kind,detail,offset,retry,artistMode])
  useEffect(()=>{
    setPhoto(undefined)
    if(detail?.kind!=='artist'||!validId(detail.id))return
    const controller=new AbortController(),signal=controller.signal
    const fetchJson=async(url:string)=>{
      const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(9000)]),credentials:'omit'})
      if(!r.ok)throw Error('Imagen no disponible')
      return r.json()
    }
    async function lookup(){
      const artist=await mb('artist/'+detail!.id,{inc:'url-rels'},signal)
      const wd=artist.relations?.find((r:any)=>r.type==='wikidata')?.url?.resource
      const id=typeof wd==='string'?wd.match(/^https?:\/\/www\.wikidata\.org\/wiki\/(Q\d+)$/)?.[1]:undefined
      if(!id)return
      const data=await fetchJson('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:id,props:'claims',format:'json',origin:'*'}))
      const file=data.entities?.[id]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value
      if(typeof file!=='string'||!file||file.length>300)return
      const commons=await fetchJson('https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({action:'query',titles:'File:'+file,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'400',format:'json',origin:'*'}))
      const page:any=Object.values(commons.query?.pages||{})[0]
      const info=page?.imageinfo?.[0],meta=info?.extmetadata||{}
      const license=meta.LicenseShortName?.value
      const url=info?.thumburl,source=info?.descriptionurl
      if(typeof license!=='string'||! /^(CC BY(?:-SA)? [1-4]\.\d|CC0|Public domain)$/i.test(license)||typeof url!=='string'||!url.startsWith('https://upload.wikimedia.org/')||typeof source!=='string'||!source.startsWith('https://commons.wikimedia.org/'))return
      // Render attribution as text, never inject remote HTML.
      const author=typeof meta.Artist?.value==='string'?new DOMParser().parseFromString(meta.Artist.value,'text/html').body.textContent?.trim().slice(0,200)||'Ver ficha de Commons':'Ver ficha de Commons'
      if(!signal.aborted)setPhoto({url,source,license,author})
    }
    void lookup().catch(()=>{})
    return()=>controller.abort()
  },[detail])
  function open(e:Entry){
    setTrail(prev=>detail?[...prev,detail]:prev);setOffset(0);setRows([]);setMore(false);setArtistMode('albums');setDetail(e)
  }
  function back(){
    setArtistMode('albums');setDetail(trail.at(-1));setTrail(prev=>prev.slice(0,-1));setOffset(0);setRows([]);setMore(false)
  }
  return <section className="waveOpenCatalog" aria-label="Catálogo musical abierto">
    <div className="line"><h2>{detail?detail.kind==='artist'?'Discografía':'Canciones del álbum':tab==='Álbumes'?'Álbumes y sencillos':tab==='Artistas'?'Artistas del catálogo mundial':'Canciones del catálogo mundial'}</h2><small>MusicBrainz</small></div>
    {detail&&<><button className="waveArtistBack" onClick={back}><ArrowLeft size={18}/> Volver al catálogo</button>
      <header className="waveArtistHero waveOpenHero">{photo&&detail.kind==='artist'?<img className="waveArtistPortrait" src={photo.url} alt={detail.title} onError={()=>setPhoto(undefined)}/>:<Artwork key={detail.id} entry={detail}/>}<div className="waveArtistIdentity"><span className="eyebrow">{detail.kind==='artist'?'ARTISTA':'LANZAMIENTO'} · MUSICBRAINZ</span><h2>{detail.title}</h2><p>{detail.artist||detail.type}</p><small>{detail.date||''}</small></div></header>
      {photo&&<small>Foto: <a href={photo.source} target="_blank" rel="noreferrer">{photo.author} · {photo.license} · Wikimedia Commons</a></small>}
      <div className="actions"><a className="btn" href={link(detail)} target="_blank" rel="noreferrer">Ficha original <ExternalLink size={15}/></a>{edition&&<a className="btn" href={'https://musicbrainz.org/release/'+edition} target="_blank" rel="noreferrer">Edición consultada</a>}</div></>}
    {detail?.kind==='artist'&&<div className="chips"><button className={artistMode==='albums'?'picked':''} aria-pressed={artistMode==='albums'} onClick={()=>{setOffset(0);setArtistMode('albums')}}>Álbumes y sencillos</button><button className={artistMode==='songs'?'picked':''} aria-pressed={artistMode==='songs'} onClick={()=>{setOffset(0);setArtistMode('songs')}}>Todas las grabaciones</button></div>}
    {!detail&&<p className="waveOpenNote">Búsqueda en directo, sin limitarse a los canales de YouTube. Las coincidencias de audio se basan en artista y título; pueden ser versiones distintas. Si no hay coincidencia clara, se indica que el audio no está disponible.</p>}
    {rows.length>0&&<div className="waveOpenRows">{rows.map((e,i)=>{const audioId=e.kind==='recording'?findAudio(e):undefined; return <article className="waveOpenRow" key={e.id+'-'+i}>
      {e.kind==='recording'?<a className="waveOpenArt" aria-label={'Ficha de '+e.title} href={link(e)} target="_blank" rel="noreferrer"><Artwork key={e.id} entry={e}/></a>:<button className="waveOpenArt" aria-label={'Ver '+e.title} onClick={()=>open(e)}><Artwork key={e.id} entry={e}/></button>}
      <div className="waveOpenText">{e.kind==='recording'?<a className="one" href={link(e)} target="_blank" rel="noreferrer">{e.title}</a>:<button className="one" onClick={()=>open(e)}>{e.title}</button>}<small>{[e.artist,e.album,e.type,e.date,duration(e.ms)].filter(Boolean).join(' · ')}</small></div>
      {e.kind==='recording'?(audioId?<button className="btn" onClick={()=>playAudio(audioId)}>Escuchar coincidencia</button>:<LinkedAudio key={e.id} entry={e} onPlay={playLinked}/>):<button className="btn" onClick={()=>open(e)}>Ver ficha</button>}
      <a className="icon" aria-label={'Fuente MusicBrainz: '+e.title} href={link(e)} target="_blank" rel="noreferrer"><ExternalLink size={16}/></a>
    </article>})}</div>}
    {busy&&<p role="status">Consultando catálogo musical…</p>}
    {error&&<p role="status">{error} <button className="btn" onClick={()=>setRetry(n=>n+1)}>Reintentar</button></p>}
    {!busy&&!error&&!rows.length&&<p>No hay coincidencias en MusicBrainz para esta consulta.</p>}
    {more&&<button className="btn" disabled={busy} onClick={()=>setOffset(next)}>Más resultados del catálogo</button>}
    <p className="waveOpenNote"><a href="https://musicbrainz.org" target="_blank" rel="noreferrer">Datos: MusicBrainz</a> · <a href="https://coverartarchive.org" target="_blank" rel="noreferrer">Portadas: Cover Art Archive</a>. Las imágenes conservan sus derechos originales. No es el catálogo de Spotify.</p>
  </section>
}
