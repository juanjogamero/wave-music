import { afterEach, expect, it, vi } from 'vitest'
import { youtubePage, youtubeChannelPage } from '../../api/providers.ts'

afterEach(() => vi.unstubAllEnvs())
it('searches globally, keeps API pagination and distinguishes playback permissions', async () => {
  vi.stubEnv('YOUTUBE_KEY', 'test-only')
  const ids = ['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc']
  const request = vi.fn(async (_name: string, url: string, _ttl?: number, _headers?: Record<string,string>) => {
    const u = new URL(url)
    if (u.pathname.endsWith('/search')) {
      expect(u.searchParams.get('q')).toBe('Artista no indexado')
      expect(u.searchParams.get('pageToken')).toBe('older')
      expect(u.searchParams.has('videoEmbeddable')).toBe(false)
      return {items: ids.map(videoId => ({id:{videoId}})), nextPageToken: 'next'}
    }
    expect(u.searchParams.get('id')).toBe(ids.join(','))
    return {items: ids.map((id,i) => ({id, snippet:{channelId:'UCca7FqUEssNMZueJT8Jn4KA',channelTitle:'Canal de prueba',title:'Tema '+i,publishedAt:'2017-01-01T00:00:00Z',categoryId:i===2?'22':'10'},status:{privacyStatus:'public',embeddable:i===0}}))}
  })
  const result = await youtubePage('Artista no indexado', 'older', request)
  expect(result.nextPageToken).toBe('next')
  expect(result.videos.map(v=>[v.id,v.embeddable])).toEqual([[ids[0],true],[ids[1],false]])
  expect(request).toHaveBeenCalledTimes(2)
  expect(JSON.stringify(result)).not.toContain('test-only')
})
it('fails without credentials before contacting provider', async () => {
  vi.stubEnv('YOUTUBE_KEY','')
  const request = vi.fn()
  await expect(youtubePage('tema', '', request)).rejects.toThrow('sin credenciales')
  expect(request).not.toHaveBeenCalled()
})

it('loads the real artist channel uploads, preserves pagination and excludes unrelated channels', async()=>{
  vi.stubEnv('YOUTUBE_KEY','test-only')
  const id='UCca7FqUEssNMZueJT8Jn4KA', uploads='UU'+id.slice(2)
  const request=vi.fn(async(_name:string,url:string)=>{
    const u=new URL(url)
    if(u.pathname.endsWith('/channels')){
      expect(u.searchParams.get('id')).toBe(id)
      return {items:[{id,snippet:{description:'Perfil QA',thumbnails:{high:{url:'https://yt3.googleusercontent.com/avatar'}}},contentDetails:{relatedPlaylists:{uploads}}}]}
    }
    if(u.pathname.endsWith('/playlistItems')){
      expect(u.searchParams.get('playlistId')).toBe(uploads)
      expect(u.searchParams.get('pageToken')).toBe('older')
      return {items:['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc'].map(videoId=>({contentDetails:{videoId}})),nextPageToken:'next'}
    }
    return {items:['aaaaaaaaaaa','bbbbbbbbbbb','ccccccccccc'].map((videoId,i)=>({id:videoId,snippet:{channelId:i===1?'UC'+'a'.repeat(22):id,channelTitle:'Artista - Topic',title:'Tema '+i,publishedAt:'2026-01-01',categoryId:'10'},status:{privacyStatus:'public',embeddable:i!==2}}))}
  })
  const r=await youtubeChannelPage(id,'older',request)
  expect(r.nextPageToken).toBe('next')
  expect(r.videos.map(v=>v.id)).toEqual(['aaaaaaaaaaa'])
  expect(r.videos[0].artistImage).toBe('https://yt3.googleusercontent.com/avatar')
  expect(request).toHaveBeenCalledTimes(3)
  expect(JSON.stringify(r)).not.toContain('test-only')
})
