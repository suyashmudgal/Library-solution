import {Readable} from 'node:stream'

export async function respond(app,request,ip,waitUntil){
  const url=new URL(request.url)
  if(!url.pathname.startsWith('/api/'))return new Response(null,{status:404})
  const req=request.body?Readable.fromWeb(request.body):Readable.from([])
  req.method=request.method
  req.waitUntil=waitUntil
  req.url=url.pathname+url.search
  req.headers={...Object.fromEntries(request.headers),host:url.host}
  req.socket={encrypted:true,remoteAddress:ip}
  const headers=new Headers()
  let response
  const res={
    statusCode:200,
    setHeader:(name,value)=>headers.set(name,value),
    end(body){response=new Response(body,{status:this.statusCode,headers})}
  }
  await app.middleware(req,res)
  return response
}
