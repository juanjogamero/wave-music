import http from 'node:http'
import handler from './api/search.mjs'

// Independent VPS adapter. The proxy handles public HTTPS; Node binds to loopback
// by default (or a private container interface when explicitly configured).
const host=process.env.WAVE_SEARCH_HOST||'127.0.0.1'
const port=Number(process.env.WAVE_SEARCH_PORT||18788)
if(!process.env.YOUTUBE_KEY||!process.env.WAVE_SEARCH_ACCESS||process.env.WAVE_SEARCH_ACCESS.length<24)throw Error('Missing private configuration (search access must have at least 24 characters)')
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port')
let active=0
const server=http.createServer({requestTimeout:30000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  let url
  try{url=new URL(req.url,'http://localhost')}catch{res.writeHead(400).end();return}
  if(url.pathname==='/health'&&req.method==='GET'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"ok":true}')
    return
  }
  if(url.pathname!=='/api/search'||req.url.length>2048){res.writeHead(404).end();return}
  if(active>=4){res.writeHead(429,{'Retry-After':'10'}).end();return}
  active++
  const adapter={
    setHeader:(key,value)=>res.setHeader(key,value),
    status(code){res.statusCode=code;return this},
    json(value){res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value));return this},
    end(){res.end();return this},
  }
  try{
    await handler({method:req.method,headers:req.headers,query:Object.fromEntries(url.searchParams)},adapter)
  }catch{
    if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'})
    if(!res.writableEnded)res.end()
  }finally{active--}
})
server.listen(port,host,()=>console.log('WAVE search listening on private interface '+host+':'+port))
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)))
