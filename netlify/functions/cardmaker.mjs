import pg from 'pg'
import ca from '../../server/supabase-ca.mjs'
import {postgresApi} from '../../server/postgres.mjs'
import {respond} from '../../server/web.mjs'

export const config={path:'/api/*',preferStatic:false}
let app,ready

function connect(){
  const url=new URL(process.env.CM_DATABASE_URL)
  if(!['postgres:','postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.pooler.supabase.com')){
    throw new Error('Expected Supabase pooler')
  }
  url.search=''
  const pool=new pg.Pool({
    connectionString:url.href,ssl:{ca,rejectUnauthorized:true},
    max:2,idleTimeoutMillis:60000,connectionTimeoutMillis:8000
  })
  pool.on('error',error=>console.warn('Idle database connection closed',error.code))
  return postgresApi(pool)
}

export default async function handler(request,context){
  try{
    app??=connect()
    if(process.env.CM_INITIAL_PASSWORD){
      ready??=app.initialisePlatform(process.env.CM_INITIAL_PASSWORD)
      await ready
    }
    return await respond(app,request,context.ip,context.waitUntil?.bind(context))
  }catch(error){
    ready=undefined
    console.error('CardMaker startup failed',error.code||error.name)
    return Response.json({error:'Admission service unavailable. Please try again later.'},
      {status:503,headers:{'Cache-Control':'no-store'}})
  }
}
