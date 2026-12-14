import assert from 'node:assert/strict'
import { test } from 'node:test'
import handler from '../api/search.mjs'
function response(){return {code:0,body:null,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(x){this.body=x;return this},end(){return this}}}
test('gateway rejects unauthorized queries and does not disclose private key',async()=>{
 process.env.YOUTUBE_KEY='private-test-key';process.env.WAVE_SEARCH_ACCESS='family-test-code'
 const res=response();await handler({method:'GET',headers:{origin:'https://juanjogamero.github.io'},query:{q:'artist'}},res)
 assert.equal(res.code,403);assert.ok(!JSON.stringify(res.body).includes('private-test-key'))
})
test('authorized search returns only public embeddable music and never returns credentials',async()=>{
 const original=globalThis.fetch
 process.env.YOUTUBE_KEY='private-test-key';process.env.WAVE_SEARCH_ACCESS='family-test-code'
 const requests=[]
 globalThis.fetch=async (url,options)=>{
   requests.push(url);assert.equal(options.headers['X-Goog-Api-Key'],'private-test-key')
   const snippet={title:'New song',channelTitle:'New artist',channelId:'UCca7FqUEssNMZueJT8Jn4KA',publishedAt:'2026-01-01T00:00:00Z',categoryId:'10'}
   return new Response(JSON.stringify(url.includes('/search?')?{nextPageToken:'next',items:[{id:{videoId:'aaaaaaaaaaa'}},{id:{videoId:'bbbbbbbbbbb'}}]}:{items:[{id:'aaaaaaaaaaa',snippet,status:{privacyStatus:'public',embeddable:true}},{id:'bbbbbbbbbbb',snippet,status:{privacyStatus:'public',embeddable:false}}]}))
 }
 try{
  const res=response();await handler({method:'GET',headers:{origin:'https://juanjogamero.github.io',authorization:'Bearer family-test-code'},query:{q:'New artist',pageToken:'older'}},res)
  assert.equal(res.code,200);assert.deepEqual(res.body.videos.map(x=>x.id),['aaaaaaaaaaa']);assert.equal(res.body.nextPageToken,'next')
  assert.ok(requests[0].includes('pageToken=older'));assert.ok(!JSON.stringify(res.body).includes('private-test-key'))
 }finally{globalThis.fetch=original}
})
