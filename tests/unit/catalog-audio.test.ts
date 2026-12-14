import { expect,it } from 'vitest'
import { findCatalogAudio, linkedVideoIds } from '../../src/catalogAudio.ts'
import { mapEntry } from '../../src/openCatalog.ts'
import type { Video } from '../../src/youtube.ts'
const id='11111111-1111-4111-8111-111111111111',rid='22222222-2222-4222-8222-222222222222',gid='33333333-3333-4333-8333-333333333333'
const e={id,kind:'recording' as const,title:'Canción',artist:'Artista'}
const v:Video={id:'aaaaaaaaaaa',title:'Artista - Canción (Official Audio)',artist:'Artista',channel:'Artista',channelId:'UCca7FqUEssNMZueJT8Jn4KA',date:'2020-01-01',music:true,embeddable:true}
it('offers exact title/artist candidate only when public index marks it embeddable',()=>{
  expect(findCatalogAudio(e,[v])).toEqual(v)
  expect(findCatalogAudio(e,[{...v,embeddable:false}])).toBeUndefined()
  expect(findCatalogAudio(e,[{...v,title:'Artista - Canción (Remix)'}])).toBeUndefined()
  expect(findCatalogAudio(e,[{...v,artist:'Otro artista'}])).toBeUndefined()
  expect(findCatalogAudio(e,[v,{...v,id:'bbbbbbbbbbb'}])).toBeUndefined()
})
it('uses a linked original release cover fallback rather than an unrelated image',()=>{
  const mapped=mapEntry({id,title:'Canción','artist-credit':[{name:'Artista'}],releases:[{id:rid,status:'Official',country:'ES','release-group':{id:gid}}]},'recording')
  expect(mapped?.cover).toBe('https://coverartarchive.org/release-group/'+gid+'/front-250')
  expect(mapped?.fallbackCover).toBe('https://coverartarchive.org/release/'+rid+'/front-250')
})

it('uses only active recording-level free streaming relations with valid YouTube IDs',()=>{
  const type='7e41ef12-a124-4324-afdb-fdbae687a89c'
  const rel=(resource:string,ended=false)=>({'type-id':type,ended,url:{resource}})
  expect(linkedVideoIds([rel('https://www.youtube.com/watch?v=aaaaaaaaaaa'),rel('https://youtu.be/aaaaaaaaaaa'),rel('https://evil.example/watch?v=bbbbbbbbbbb'),rel('https://youtu.be/ccccccccccc',true),{'type-id':'other',url:{resource:'https://youtu.be/ddddddddddd'}}])).toEqual(['aaaaaaaaaaa'])
})
