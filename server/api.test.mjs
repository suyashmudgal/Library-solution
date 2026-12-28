import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createApi} from './api.mjs'

import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import {postgresApi} from './postgres.mjs'

async function setupPostgres(){
  const db=new PGlite()
  await db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
  return {app:postgresApi({query:db.query.bind(db),end:()=>db.close()}),db}
}

for(const engine of ['SQLite','Postgres'])test(engine+' workspaces, onboarding, approval, snapshots and access revocation',async t=>{
  const {app,db}=engine==='SQLite'?{app:createApi(':memory:')}:await setupPostgres()
  const server=createServer(app.middleware)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.close();return app.close()})
  const origin='http://127.0.0.1:'+server.address().port
  function client(){
    let cookie='',id=''
    return async(route,body,status=200)=>{
      const result=await fetch(origin+'/api/'+route,{headers:{cookie,'X-Workspace':id,'Content-Type':'application/json',origin},
        method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
      if(result.headers.has('set-cookie'))cookie=result.headers.get('set-cookie').split(';')[0]
      const data=await result.json()
      assert.equal(result.status,status,route+' '+(data?.error||''))
      if(route==='login')id=data.id
      return data
    }
  }
  const platform=client(),a=client(),b=client(),guest=client()
  await assert.rejects(app.initialisePlatform('short'),/CM_INITIAL_PASSWORD/)
  const password='test-only-platform-password'
  await app.initialisePlatform(password)
  await app.initialisePlatform()
  await platform('login',{username:'rangzip',password})
  const {code}=await platform('invite',{})
  const signup={code,username:'newowner',password:'example-only-2026'}
  await guest('signup',{...signup,code:'wrong'},400)
  await guest('signup',{...signup,code:'https://example.org/admin/login?signup#invite='+code})
  await guest('signup',signup,403)
  const invited=client()
  assert.equal((await invited('login',signup)).role,'owner')
  const first=await platform('owners',{username:'first'})
  const second=await platform('owners',{username:'second'})
  await platform('owners',{username:'first'},409)
  await guest('members',null,401)
  await a('login',first)
  await a('members',null,403)
  await a('owners',{username:'third'},403)
  await b('login',second)
  const card={brand:'First',pattern:'Wave',plan:'Reading',color:'#123456'}
  await a('design',card)
  await b('design',{...card,brand:'Second',askSeat:true,askGuardian:true})
  const {version}=await a('session')
  assert.equal((await guest('join?org='+first.id)).brand,'First')
  const form={name:'Test Member',mobile:'9000000000',membershipPlan:'1 Month',paymentDate:'2026-10-10',joiningDate:'2026-10-10',feePaid:100}
  const originalFetch=globalThis.fetch
  const sent=[]
  let failDelivery=true
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    if(!String(url).startsWith('https://script.google.com/'))return originalFetch(url,options)
    const data=JSON.parse(options.body)
    if(data.row&&failDelivery)throw Error('offline')
    if(data.row)sent.push(data)
    return Response.json({ok:true,owner:data.owner,sheet:data.sheet})
  })
  const link={action:'connect',sheet:'s'.repeat(32),key:'a'.repeat(48),hook:'https://script.google.com/macros/s/'+'A'.repeat(40)+'/exec'}
  await guest('sheets',null,401)
  await a('sheets',{...link,hook:'https://example.org'},400)
  await a('sheets',link)
  await b('sheets',link,409)
  await b('sheets',{...link,sheet:'b'.repeat(32)})
  const {ticket,memberId}=await guest('join?org='+first.id,{...form,account:second.id})
  assert.equal((await a('sheets')).pending,1)
  assert.equal((await b('sheets')).pending,0)
  failDelivery=false
  await a('sheets',{action:'retry'})
  await a('sheets',{action:'retry'})
  assert.equal(sent.length,1)
  assert.equal(sent[0].owner,first.id)
  assert.equal(sent[0].row[0],memberId)
  assert.ok(!JSON.stringify(sent).includes(ticket))
  assert.equal((await a('sheets',{action:'disconnect'})).sheet,null)
  await guest('join?org='+second.id,form,400)
  assert.equal((await a('members')).length,1)
  assert.equal((await b('members')).length,0)
  await b('member?id='+memberId,null,404)
  for(const action of ['approve','delete','reject'])await b(action,{memberId},404)
  await guest('receipt?key='+memberId,null,404)
  await a('approve',{memberId,version:'stale'},409)
  await a('approve',{memberId,version})
  await a('design',{...card,brand:'Updated'})
  const result=await guest('receipt?key='+ticket)
  assert.equal(result.design.brand,'First')
  assert.equal(result.status,'APPROVED')
  const business={id:first.id,category:'Gym',sold:true}
  await a('business',business,403)
  await platform('business',business)
  const summary=(await platform('owners')).find(o=>o.id===first.id)
  assert.equal(summary.category,'Gym')
  assert.equal(summary.sold,1)
  assert.equal(Number(summary.approved),1)
  assert.equal(result.mobile,undefined)
  if(db){
    await db.query("INSERT INTO cardmaker.requests(id,account,ticket,form,status,issued) SELECT 'test'||n,account,'receipt'||n,form,status,issued FROM cardmaker.requests CROSS JOIN generate_series(1,599) AS n WHERE id=$1",[memberId])
    const list=await a('members')
    assert.equal(list.length,600)
    const bytes=Buffer.byteLength(JSON.stringify(list))
    t.diagnostic('600 member dashboard response in bytes: '+bytes)
    const initial=await a('members?since=')
    assert.equal(initial.members.length,600)
    const refresh='members?since='+encodeURIComponent(initial.version)
    assert.deepEqual(await a(refresh),{version:initial.version})
    assert.ok(bytes<300000)
    assert.equal((await b('members')).length,0)
    await db.query("DELETE FROM cardmaker.requests WHERE id LIKE 'test%'")
    assert.equal((await a(refresh)).members.length,1)
  }
  await a('logout',{})
  await a('members',null,401)
  assert.equal((await a('login',first)).design.brand,'Updated')
  await platform('access',{id:first.id,enabled:false})
  await a('members',null,401)
  await guest('join?org='+first.id,null,404)
  await platform('access',{id:first.id,enabled:true})
  await a('login',first)
  assert.equal((await a('members'))[0].memberId,memberId)
  await a('reset-password',{id:second.id},403)
  const replacement=await platform('reset-password',{id:first.id})
  await a('members',null,401)
  await a('login',first,401)
  await a('login',replacement)
  assert.equal((await a('members'))[0].memberId,memberId)
  await guest('join?org='+second.id,{...form,seatNumber:'B12',fatherName:'Guardian'})
  assert.equal(sent[1].sheet,'b'.repeat(32))
  assert.equal((await b('members'))[0].seatNumber,'B12')
  await a('delete',{memberId})
  assert.equal((await a('members')).length,0)
  await guest('receipt?key='+ticket,null,404)
  assert.equal((await b('members')).length,1)
})
import {respond} from './web.mjs'
import handler from '../netlify/functions/cardmaker.mjs'

test('public HTTPS function handles admission links and secure owner cookies',async t=>{
  const app=createApi(':memory:')
  t.after(()=>app.close())
  const owner=await app.provision('sample')
  const origin='https://demo.example.org'
  const call=(path,body,headers={})=>respond(app,new Request(origin+'/api/'+path,{
    headers:{origin,'Content-Type':'application/json',...headers},
    method:body?'POST':'GET',body:body?JSON.stringify(body):undefined
  }),'192.0.2.1')
  const login=await call('login',owner)
  const cookie=login.headers.get('set-cookie')
  assert.match(cookie,/HttpOnly.*Secure/)
  const design={brand:'Shop',pattern:'Wave',plan:'Monthly',color:'#123456'}
  const saved=await call('design',design,{cookie:cookie.split(';')[0],'X-Workspace':owner.id})
  assert.equal(saved.status,200)
  assert.equal((await (await call('join?org='+owner.id)).json()).brand,'Shop')
  assert.equal((await call('members')).status,401)
  assert.equal((await call('login',owner,{origin:'https://another.example.org'})).status,403)
  assert.equal(typeof handler,'function')
})
