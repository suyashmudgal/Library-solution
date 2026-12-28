import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createApi} from './api.mjs'

test('separate workspaces, onboarding, approval, snapshots and access revocation',async t=>{
  const app=createApi(':memory:')
  const server=createServer(app.middleware)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.close();app.close()})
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
  const {ticket,memberId}=await guest('join?org='+first.id,{...form,account:second.id})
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
  assert.equal(result.mobile,undefined)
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
  assert.equal((await b('members'))[0].seatNumber,'B12')
})
