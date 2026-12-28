import {createServer} from 'node:http'
import {readFileSync,existsSync,createReadStream,statSync} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
import {createApi} from './api.mjs'

const root=resolve(process.env.CM_DIST || 'dist')
const index=readFileSync(resolve(root,'index.html'))
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'}
const api=createApi()
if(process.env.NODE_ENV==='production')await api.initialisePlatform(process.env.CM_INITIAL_PASSWORD)
const port=Number(process.env.PORT||5174)
function serve(req,res){
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  if(req.url==='/healthz'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('ok')}
  api.middleware(req,res,()=>{
    const path=req.url.split('?')[0]
    const file=resolve(root,'.'+path)
    const mime=types[extname(file)]
    if(file.startsWith(root+sep)&&mime&&existsSync(file)&&statSync(file).isFile()){
      res.setHeader('Content-Type',mime)
      return createReadStream(file).pipe(res)
    }
    if(extname(path)||req.method!=='GET'){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type','text/html; charset=utf-8')
    res.setHeader('Cache-Control','no-cache')
    res.end(index)
  })
}
const server=createServer(serve)
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('CardMaker listening on port',server.address().port))
