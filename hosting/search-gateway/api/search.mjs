// Server-side only. This gateway uses YouTube's public Data API and never handles audio URLs.
const allowedOrigin='https://juanjogamero.github.io'
const videoId=/^[A-Za-z0-9_-]{11}$/
const channelId=/^UC[A-Za-z0-9_-]{22}$/
const cache=new Map()
export default async function handler(req,res){
  const origin=req.headers.origin
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Vary','Origin')
  if(origin===allowedOrigin)res.setHeader('Access-Control-Allow-Origin',allowedOrigin)
  res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Authorization')
  if(req.method==='OPTIONS')return res.status(origin===allowedOrigin?204:403).end()
  if(req.method!=='GET')return res.status(405).json({error:'Método no permitido'})
  const secret=process.env.WAVE_SEARCH_ACCESS, key=process.env.YOUTUBE_KEY
  if(!secret||!key)return res.status(503).json({error:'Búsqueda global aún no configurada'})
  if(origin!==allowedOrigin||req.headers.authorization!=='Bearer '+secret)return res.status(403).json({error:'Acceso requerido'})
  const q=typeof req.query.q==='string'?req.query.q.trim():''
  const pageToken=typeof req.query.pageToken==='string'?req.query.pageToken:''
  if(q.length<2||q.length>120||pageToken.length>512||!/^[A-Za-z0-9_=-]*$/.test(pageToken))return res.status(400).json({error:'Consulta no válida'})
  const cacheKey=JSON.stringify([q,pageToken])
  const now=Date.now(), hit=cache.get(cacheKey)
  if(hit&&hit.until>now)return res.status(200).json(hit.data)
  try{
    const get=async (path,params)=>{
      const response=await fetch('https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams(params),{headers:{'X-Goog-Api-Key':key},signal:AbortSignal.timeout(12000)})
      if(!response.ok)throw Object.assign(Error('YouTube no disponible'),{status:response.status})
      return response.json()
    }
    const search=await get('search',{part:'snippet',type:'video',videoCategoryId:'10',videoEmbeddable:'true',regionCode:'ES',maxResults:'50',q,...(pageToken?{pageToken}:{})})
    const ids=[...new Set((search.items||[]).map(x=>x.id?.videoId).filter(x=>typeof x==='string'&&videoId.test(x)))]
    const detail=ids.length?await get('videos',{part:'snippet,status',id:ids.join(',')}):{items:[]}
    const byId=new Map((detail.items||[]).map(x=>[x.id,x]))
    const videos=ids.flatMap(id=>{
      const x=byId.get(id),s=x?.snippet
      if(!s||x.status?.privacyStatus!=='public'||x.status?.embeddable!==true||s.categoryId!=='10'||!channelId.test(s.channelId)||typeof s.title!=='string'||typeof s.channelTitle!=='string'||typeof s.publishedAt!=='string')return []
      return [{id,title:s.title,artist:s.channelTitle,channel:s.channelTitle,channelId:s.channelId,date:s.publishedAt.slice(0,10),music:true,embeddable:true}]
    })
    const data={videos,nextPageToken:typeof search.nextPageToken==='string'?search.nextPageToken:''}
    if(cache.size>=100)cache.delete(cache.keys().next().value)
    cache.set(cacheKey,{until:now+300000,data})
    return res.status(200).json(data)
  }catch(e){return res.status(e.status===403||e.status===429?429:502).json({error:'Búsqueda temporalmente no disponible; no se ha ampliado la cuota.'})}
}
