import { expect, it } from 'vitest'
import { rankMusic, artistLabel, songLabel, type Video } from '../../src/youtube.ts'
const row=(id:string,artist:string,title:string,extra:Partial<Video>={}):Video=>({id,artist,channel:artist,title,date:'2026-01-01',channelId:'UCca7FqUEssNMZueJT8Jn4KA',music:true,embeddable:true,...extra})
it('prioriza el artista exacto frente a un título coincidente y limpia Topic',()=>{
  const results=rankMusic([row('aaaaaaaaaaa','Otro artista','El Barrio'),row('bbbbbbbbbbb','El Barrio - Topic','Mi secreto'),row('ccccccccccc','Otra banda','Barrio'),row('ddddddddddd','Otro canal','El Barrio cover')],'El Barrio')
  expect(results.map(x=>x.id)).toEqual(['bbbbbbbbbbb','aaaaaaaaaaa'])
  expect(artistLabel(results[0].artist)).toBe('El Barrio')
})
it('ordena título y artista incluso con orden inverso, y prefiere audio oficial',()=>{
  const results=rankMusic([row('aaaaaaaaaaa','Artista','Artista - Tema (Video Oficial)'),row('bbbbbbbbbbb','Artista - Topic','Tema'),row('ccccccccccc','Artista','Tema (Bass Boosted)'),row('ddddddddddd','Artista','Tema',{embeddable:false})],'Tema Artista')
  expect(results.map(x=>x.id)).toEqual(['bbbbbbbbbbb'])
  expect(songLabel(row('aaaaaaaaaaa','Artista','Artista - Tema (Video Oficial)'))).toBe('Tema')
})
it('solo devuelve otras versiones cuando se solicitan',()=>{
  const v=row('aaaaaaaaaaa','Artista','Tema instrumental')
  expect(rankMusic([v],'Tema Artista')).toEqual([])
  expect(rankMusic([v],'Tema Artista',true)).toEqual([v])
})
