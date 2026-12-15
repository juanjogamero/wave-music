import { describe, expect, it, vi } from 'vitest'
import { makeAuthorizedYtdlp } from '../../api/authorized-ytdlp.ts'
const row={id:'30fc05fb-b630-404c-8d63-70ee98ad77db',title:'Tema QA',creator:'Autor QA',
  provider:'jamendo',source:'jamendo',category:'music',mature:false,duration:247000,
  license:'by',license_url:'https://creativecommons.org/licenses/by/3.0/',
  foreign_landing_url:'https://www.jamendo.com/track/225617',creator_url:'https://www.jamendo.com/artist/342524/qa',
  url:'https://prod-1.storage.jamendo.com/?trackid=225617&format=mp32'}
const entry={approved:true,rights:'Registro de prueba',expiresAt:'2035-01-01T00:00:00Z',territories:['ES'],recording:row}
const now=()=>Date.parse('2026-12-15T00:00:00Z')
describe('adaptador privado yt-dlp',()=>{
  it('solo publica pistas y artistas de un registro autorizado',async()=>{
    const check=vi.fn(async()=>true),verify=vi.fn(async()=>[row.url])
    const registry=makeAuthorizedYtdlp([entry],check,verify,now)
    expect(registry.enabled()).toBe(true)
    const result=await registry.adapter.search('Autor QA',0)
    expect(result.tracks).toHaveLength(1)
    expect(result.artists).toEqual([{id:'342524',name:'Autor QA',source:'Jamendo'}])
    expect(result.tracks[0].id).toMatch(/^[a-f0-9]{32}$/)
    expect(registry.artistTracks('342524')).toEqual(result.tracks)
    expect(await registry.playback.resolve(result.tracks[0])).toEqual([row.url])
    expect(check).toHaveBeenCalledOnce()
    expect(verify).toHaveBeenCalledOnce()
  })
  it('rechaza entradas sin aprobación, fuentes arbitrarias y licencias incompatibles',()=>{
    for(const bad of [{...entry,approved:false},{...entry,recording:{...row,url:'https://example.com/song.mp3'}},
      {...entry,recording:{...row,license:'by-nc'}},{...entry,recording:{...row,source:'youtube'}}])
      expect(()=>makeAuthorizedYtdlp([bad])).toThrow()
    expect(()=>makeAuthorizedYtdlp([entry,entry])).toThrow()
  })
  it('no habilita registros vacíos, caducados o fuera de territorio',async()=>{
    for(const rows of [[],[{...entry,expiresAt:'2026-01-01T00:00:00Z'}],[{...entry,territories:['US']}]]) {
      const r=makeAuthorizedYtdlp(rows,vi.fn(async()=>true),vi.fn(async()=>[row.url]),now)
      expect(r.enabled()).toBe(false)
      expect((await r.adapter.search('Autor QA',0)).tracks).toEqual([])
    }
  })
  it('no devuelve URL cuando falla la revalidación o el proceso, ni ejecuta por un id ajeno',async()=>{
    const check=vi.fn(async()=>false),verify=vi.fn(async()=>[row.url])
    const r=makeAuthorizedYtdlp([entry],check,verify,now)
    const t=(await r.adapter.search('Autor QA',0)).tracks[0]
    expect(await r.playback.resolve({...t,id:'bad'})).toEqual([])
    expect(await r.playback.resolve({...t,ref:'bad'})).toEqual([])
    expect(check).not.toHaveBeenCalled()
    expect(await r.playback.resolve(t)).toEqual([])
    expect(check).toHaveBeenCalledOnce()
    verify.mockResolvedValue([])
    expect(await r.playback.resolve(t)).toEqual([])
    expect(check).toHaveBeenCalledOnce()
  })
})
