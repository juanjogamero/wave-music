import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import handler from '../hosting/search-gateway/api/search.mjs'
if(!process.env.YOUTUBE_KEY)throw Error('Falta YOUTUBE_KEY')
process.env.WAVE_SEARCH_ACCESS=randomBytes(32).toString('hex')
const queries=['JC Reyes Sin que lo sepan','Adele Hello','Queen Bohemian Rhapsody']
for(const q of queries){
  const res={code:0,body:null,setHeader(){},status(n){this.code=n;return this},json(x){this.body=x;return this},end(){return this}}
  await handler({method:'GET',headers:{origin:'https://juanjogamero.github.io',authorization:'Bearer '+process.env.WAVE_SEARCH_ACCESS},query:{q}},res)
  assert.equal(res.code,200,'La API oficial no respondió a la consulta de control: '+q)
  assert.ok(res.body.videos.length>0,'Sin publicaciones insertables: '+q)
  assert.ok(res.body.videos.every(x=>x.music&&x.embeddable),'Resultado no insertable')
  console.log('Búsqueda oficial real:',q,'—',res.body.videos.length,'publicaciones insertables')
}
