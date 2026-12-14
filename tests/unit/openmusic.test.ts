import { describe, expect, it, vi } from 'vitest'
import { openTrack, jamendo, searchOpenMusic } from '../../src/openmusic.ts'
const row={id:'30fc05fb-b630-404c-8d63-70ee98ad77db',title:'Tema original QA',creator:'Artista original QA',
  provider:'jamendo',source:'jamendo',category:'music',mature:false,duration:247000,
  license:'by',license_url:'https://creativecommons.org/licenses/by/3.0/',
  foreign_landing_url:'https://www.jamendo.com/track/225617',creator_url:'https://www.jamendo.com/artist/342524/qa',
  url:'https://prod-1.storage.jamendo.com/?trackid=225617&format=mp32'}
describe('música abierta nativa',()=>{
  it('conserva identidad, duración, licencia y atribución',()=>{
    const r=openTrack(row)!
    expect(r.track).toMatchObject({source:'Jamendo',seconds:247,free:true,artistId:'342524',licenseUrl:row.license_url,status:'detected'})
    expect(r.audio).toBe(row.url)
  })
  it('rechaza previews no reconocidas, URLs externas, licencias ausentes y pistas restringidas',()=>{
    for(const bad of [{url:'https://unknown.example/song.mp3'},{url:row.url.replace('225617','1')},
      {url:row.url+'&token=abc'},{url:row.url.replace('mp32','preview')},{license:'by-nc'},
      {license_url:'https://unknown.example/license'},{mature:true},{duration:30000},{category:'podcast'}])
      expect(openTrack({...row,...bad})).toBeNull()
  })
  it('consulta anónimamente con máximo 20 y conserva paginación federada',async()=>{
    const fetch=vi.spyOn(globalThis,'fetch').mockImplementation(async(input)=>{
      const u=new URL(String(input))
      if(Number(u.searchParams.get('page_size'))>20)return new Response('',{status:401})
      return new Response(JSON.stringify({results:[row],page:2,page_count:3}))
    })
    try {
      const result=await searchOpenMusic('Artista original QA',24)
      expect(result.tracks).toHaveLength(1)
      expect(result.more).toBe(true)
      const u=new URL(String(fetch.mock.calls[0][0]))
      expect(u.searchParams.get('page_size')).toBe('20')
      expect(u.searchParams.get('page')).toBe('2')
    } finally {fetch.mockRestore()}
  })
  it('reconsulta la ficha al reproducir y rechaza cambios de identidad o licencia',async()=>{
    const t=openTrack(row)!.track
    const fetch=vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify(row)))
    try {
      expect(await jamendo.resolve(t)).toEqual([row.url])
      fetch.mockResolvedValue(new Response(JSON.stringify({...row,license:'by-nc'})))
      expect(await jamendo.resolve(t)).toEqual([])
      expect(await jamendo.resolve({...t,ref:'bad'})).toEqual([])
    } finally {fetch.mockRestore()}
  })
})
