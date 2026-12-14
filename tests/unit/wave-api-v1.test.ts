import { describe, expect, it } from 'vitest'
import type { Track } from '../../src/model.ts'
import { groupRecordings, searchCatalog } from '../../src/wave-catalog.ts'
import { activeLine, validLines } from '../../src/lyrics.ts'
import { makeLyricsRegistry } from '../../api/lyrics.ts'
const t:Track={id:'a'.repeat(32),ref:'one',artistId:'artist',source:'Audius',artist:'Artista QA',title:'Tema QA',seconds:120,version:'as-listed',genre:'Pop',year:2026,date:'2026-01-01',link:'https://audius.co/qa',status:'detected',territory:'Sin verificar',free:true,isrc:'QA1234567890',explicit:false}
describe('catálogo federado v1',()=>{
  it('agrupa por identidad fuerte, prefiere candidatos sin confundirlos con audio comprobado',()=>{
    const mb:Track={...t,id:'0'.repeat(32),source:'MusicBrainz',ref:'mb',free:false}
    const groups=groupRecordings([mb,t,{...t,id:'b'.repeat(32),version:'remix'},{...t,id:'c'.repeat(32),isrc:undefined}])
    expect(groups).toHaveLength(3)
    expect(groups[0].track.id).toBe(t.id)
    expect(groups[0].alternatives).toHaveLength(2)
    expect(groups[0].availability).toBe('candidate')
    expect(groupRecordings([mb])[0].availability).toBe('metadata-only')
  })
  it('conserva duraciones y versiones incompatibles, incluso con ISRC igual',()=>{
    expect(groupRecordings([t,{...t,id:'b'.repeat(32),seconds:122},{...t,id:'c'.repeat(32),seconds:124}])).toHaveLength(2)
  })
  it('conserva resultados si falla una fuente, distingue metadatos y respeta filtros familiares',async()=>{
    const result=await searchCatalog([
      {name:'Audius',search:async()=>({tracks:[t,{...t,id:'b'.repeat(32),explicit:true},{...t,id:'c'.repeat(32),artist:'Otro',title:'QA falso'}],more:true})},
      {name:'MusicBrainz',search:async()=>{throw Error('offline')}},
    ],'Artista QA',24,true)
    expect(result.tracks.map(x=>x.id)).toEqual([t.id])
    expect(result.partial).toBe(true)
    expect(result.nextOffset).toBe(48)
    expect(result.providers.map(x=>x.status)).toEqual(['ok','error'])
  })
  it('separa homónimos mediante identificadores de origen',async()=>{
    const result=await searchCatalog([{name:'Audius',search:async()=>({tracks:[],artists:[
      {source:'Audius',id:'a',name:'Artista QA'},{source:'Audius',id:'b',name:'Artista QA'}]})}], 'Artista QA')
    expect(result.artists).toHaveLength(2)
  })
})
describe('letras autorizadas y reloj karaoke',()=>{
  const lines=[{at:0,text:'Texto original de prueba'},{at:5,text:'Segunda línea de prueba'},{at:10,text:'Fin de la prueba'}]
  const entry={source:t.source,ref:t.ref,trackId:t.id,artist:t.artist,title:t.title,version:t.version,isrc:t.isrc,territories:['ES'],language:'es',attribution:'QA',rights:'Fixture original de prueba',approved:true,expiresAt:'2099-01-01T00:00:00Z',duration:t.seconds,lines}
  it('selecciona la línea al avanzar, retroceder y antes de empezar',()=>{
    expect(activeLine(lines,-1)).toBe(-1)
    expect(activeLine(lines,10)).toBe(2)
    expect(activeLine(lines,4.9)).toBe(0)
    expect(activeLine(lines,5)).toBe(1)
  })
  it('no entrega letras de otra versión ni tras caducidad',()=>{
    const resolve=makeLyricsRegistry([entry])
    expect(resolve(t).status).toBe('available')
    expect(resolve({...t,ref:'other'}).status).toBe('unavailable')
    expect(resolve({...t,id:'b'.repeat(32)}).status).toBe('unavailable')
    expect(resolve({...t,seconds:124}).status).toBe('unavailable')
    expect(resolve({...t,version:'remix'}).status).toBe('unavailable')
    expect(makeLyricsRegistry([{...entry,territories:['US']}])(t).status).toBe('unavailable')
    expect(resolve(t,Date.parse('2100-01-01'))).toEqual({status:'unavailable'})
    expect(makeLyricsRegistry([])(t)).toEqual({status:'unavailable'})
  })
  it('rechaza derechos no aprobados, líneas desordenadas, duplicadas y tiempos imposibles',()=>{
    expect(()=>makeLyricsRegistry([{...entry,approved:false}])).toThrow()
    expect(()=>makeLyricsRegistry([entry,entry])).toThrow()
    expect(validLines([...lines].reverse(),120)).toBe(false)
    expect(validLines([{at:0,text:'Texto original',words:[{at:0,text:'Texto'},{at:1,text:'original'}]}],120)).toBe(true)
    expect(validLines([{at:0,text:'Texto original',words:[{at:0,text:'Texto'},{at:121,text:'original'}]}],120)).toBe(false)
    expect(validLines([{at:121,text:'fuera de duración'}],120)).toBe(false)
  })
})
