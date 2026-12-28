import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {deliver,sendSheet,validHook} from './sheets.mjs'
import {calculateValidTill,determineCardStatus} from '../src/utils/dateUtils.js'

const random = (n=20)=>randomBytes(n).toString('hex')
const digest = value=>createHash('sha256').update(value).digest('hex')
const derive = promisify(scrypt)
function check(ok,message='Invalid request',status=400){
  if(!ok)throw Object.assign(new Error(message),{status})
}
function field(value,max){
  check(typeof value==='string' && value.trim() && value.length<=max)
  return value.trim()
}
function design(input){
  check(input && /^#[a-f0-9]{6}$/i.test(input.color) && ['Wave','Orbit','Ribbon'].includes(input.pattern))
  const logo=input.logo||''
  check(!logo || /^data:image\/webp;base64,[a-zA-Z0-9+/=]{1,16000}$/.test(logo))
  const custom={}
  if(input.art){
    check(typeof input.art==='string' && /^data:image\/(webp|jpeg);base64,[a-zA-Z0-9+/=]{1,120000}$/.test(input.art),'Invalid card image')
    check(Array.isArray(input.layout)&&input.layout.length===6)
    custom.art=input.art
    custom.layout=input.layout.map(point=>{
      check(Array.isArray(point)&&point.length===3&&point.every(Number.isFinite))
      const [x,y,size]=point
      check(x>=0&&x<=510&&y>=0&&y<=342&&size>=0&&size<=36)
      return [x,y,size]
    })
  }
  return {brand:field(input.brand,40),plan:field(input.plan,22),pattern:input.pattern,color:input.color,logo,...custom,
    askSeat:input.askSeat===true,askGuardian:input.askGuardian===true}
}
function application(input,settings){
  const {mobile,membershipPlan,joiningDate,paymentDate}=input
  const feePaid=Number(input.feePaid)
  check(/^[6-9]\d{9}$/.test(mobile) && ['1 Month','3 Months','6 Months','12 Months'].includes(membershipPlan))
  check([joiningDate,paymentDate].every(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))) && feePaid>0 && feePaid<1e9)
  return {name:field(input.name,100),fatherName:settings.askGuardian?field(input.fatherName,100):'',
    seatNumber:settings.askSeat?field(input.seatNumber,30):'',mobile,membershipPlan,joiningDate,paymentDate,feePaid,
    validTill:calculateValidTill(joiningDate,membershipPlan)}
}

export function createHandler(db){
  const sql=s=>db.prepare(s)
  async function provision(username,role='owner',password=randomBytes(15).toString('base64url')){
    username=field(username,48).toLowerCase()
    check(/^[a-z0-9][a-z0-9._@-]{2,47}$/.test(username),'Use a username with 3–48 letters, numbers or . _ @ -')
    const salt=random()
    const hash=await derive(password,salt,64)
    const id=random(12)
    const row=await sql('INSERT INTO accounts(id,username,role,salt,password) VALUES (?,?,?,?,?) ON CONFLICT(username) DO NOTHING').run(id,username,role,salt,hash)
    check(row.changes,'Username already exists',409)
    return {id,username,password}
  }
  function profile(account){
    if(!account)return null
    return {id:account.id,username:account.username,role:account.role,design:JSON.parse(account.design)}
  }
  function member(row,privateView=true){
    check(row,'Application not found',404)
    const form=JSON.parse(row.form)
    const {name,joiningDate,membershipPlan,validTill}=form
    return {...(privateView?form:{name,joiningDate,membershipPlan,validTill}),memberId:row.id,ticket:row.ticket,
      status:row.status,cardStatus:determineCardStatus(row.status,validTill),design:JSON.parse(row.issued)}
  }
  const counts=new Map()
  function limit(key,max){
    const minute=Math.floor(Date.now()/60000)
    if(counts.get('minute')!==minute){counts.clear();counts.set('minute',minute)}
    const count=(counts.get(key)||0)+1
    counts.set(key,count)
    check(count<=max,'Please try again in a minute.',429)
  }
  async function handle(req,res){
    const url=new URL(req.url,'http://localhost')
    const route=url.pathname.slice(5)
    const post=req.method==='POST'
    check(post || req.method==='GET')
    let input={}
    if(post){
      check(req.headers['content-type']==='application/json')
      if(req.headers.origin)check(new URL(req.headers.origin).host===req.headers.host,'Origin mismatch',403)
      let data=''
      req.setEncoding('utf8')
      for await(const part of req){data+=part;check(data.length<(route==='design'?145000:30000))}
      try{input=JSON.parse(data)}catch{check(false)}
      check(input && typeof input==='object')
    }
    const token=req.headers.cookie?.match(/(?:^|; *)cm_owner=([a-f0-9]+)/)?.[1]||''
    const needsAccount=token&&!['join','receipt','login','signup','logout'].includes(route)
    const current=needsAccount && await sql('SELECT a.id,a.username,a.role,a.design FROM sessions s JOIN accounts a ON a.id=s.account WHERE token=? AND expires>? AND enabled=1').get(digest(token),Date.now())
    const cookie=(value,age)=>res.setHeader('Set-Cookie','cm_owner='+value+'; HttpOnly; Path=/api; SameSite=Strict; Max-Age='+age+(req.socket.encrypted||process.env.CM_HTTPS==='1'?'; Secure':''))
    if(route==='session'&&!post)return profile(current)
    if(route==='signup'&&post){
      limit('signup'+req.socket.remoteAddress,10)
      const code=String(input.code||'').match(/\b[a-f0-9]{32}\b/i)?.[0].toLowerCase()
      check(code,'Use the 32-character invitation code or the full signup link.')
      const invite='invite-'+digest(code).slice(0,40)
      const username=field(input.username,48).toLowerCase()
      const password=field(input.password,160)
      check(/^[a-z0-9][a-z0-9._@-]{2,47}$/.test(username)&&!username.startsWith('invite-'),'Use 3–48 English letters or numbers without spaces. You can also use . _ @ -')
      check(password.length>=12,'Use a password of at least 12 characters.')
      const salt=random(),hash=await derive(password,salt,64)
      try{
        const result=await sql("UPDATE accounts SET username=?,salt=?,password=? WHERE username=? AND enabled=1 AND role='owner' AND design IS NULL").run(username,salt,hash,invite)
        check(result.changes,'This invitation was used, paused or not found. Already registered? Sign in with your username and password.',403)
      }catch(error){
        if(error.code==='23505'||error.message.includes('UNIQUE constraint'))check(false,'Username already in use.',409)
        throw error
      }
      return true
    }
    if(route==='login'&&post){
      limit('login'+req.socket.remoteAddress,20)
      const user=await sql('SELECT * FROM accounts WHERE username=? AND enabled=1').get(field(input.username,48).toLowerCase())
      const hash=await derive(field(input.password,160),user?.salt||random(),64)
      check(user && timingSafeEqual(hash,user.password),'Incorrect login or inactive account.',401)
      const id=random(32)
      await sql('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),digest(token))
      await sql('INSERT INTO sessions VALUES (?,?,?)').run(digest(id),user.id,Date.now()+86400000)
      cookie(id,86400)
      return profile(user)
    }
    if(route==='logout'&&post){
      await sql('DELETE FROM sessions WHERE token=?').run(digest(token))
      cookie('',0)
      return true
    }
    if(route==='join'){
      const org=await sql("SELECT id,design,sheet_id FROM accounts WHERE id=? AND role='owner' AND enabled=1").get(url.searchParams.get('org'))
      check(org?.design,'This admission link is unavailable.',404)
      if(!post){
        const profile=JSON.parse(org.design)
        delete profile.art
        delete profile.layout
        return profile
      }
      limit('join'+req.socket.remoteAddress,40)
      const memberId='MEM'+random(5).toUpperCase(),ticket=random()
      const form=application(input,JSON.parse(org.design))
      await sql('INSERT INTO requests(id,account,ticket,form,sheet_pending) VALUES (?,?,?,?,?)').run(memberId,org.id,ticket,JSON.stringify(form),org.sheet_id)
      if(org.sheet_id){
        const job=deliver(sql,org.id,memberId).catch(()=>false)
        if(req.waitUntil)req.waitUntil(job)
        else await job
      }
      return {ticket,memberId}
    }
    if(route==='receipt'&&!post){
      return member(await sql('SELECT * FROM requests WHERE ticket=?').get(url.searchParams.get('key')),false)
    }
    check(current,'Please sign in again.',401)
    check(req.headers['x-workspace']===current.id,'Account changed. Please reload.',401)
    if(current.role==='platform'){
      if(route==='invite'&&post){
        const code=random(16)
        const owner=await provision('invite-'+digest(code).slice(0,40))
        return {code,username:owner.username}
      }
      if(route==='owners'&&post){
        check(!String(input.username).trim().toLowerCase().startsWith('invite-'),'Choose a username without the invite- prefix.')
        return provision(input.username)
      }
      if(route==='business'&&post){
        const id=field(input.id,24)
        check(['Library','Gym','Coaching','Academy','Club','Other','Unclassified'].includes(input.category)&&typeof input.sold==='boolean')
        const result=await sql("UPDATE accounts SET category=?,sold=? WHERE id=? AND role='owner' AND username NOT LIKE 'invite-%'").run(input.category,input.sold?1:0,id)
        check(result.changes,'Business not found',404)
        return true
      }
      if(route==='owners')return (await sql(`SELECT a.id,a.username,a.enabled,a.design,a.category,a.sold,
        (SELECT count(*) FROM requests r WHERE r.account=a.id) AS total,
        (SELECT count(*) FROM requests r WHERE r.account=a.id AND r.status='APPROVED') AS approved,
        (SELECT count(*) FROM requests r WHERE r.account=a.id AND r.status='PENDING') AS pending
        FROM accounts a WHERE a.role='owner' ORDER BY a.rowid DESC`).all()).map(({design,...owner})=>({...owner,brand:JSON.parse(design)?.brand}))
      if(route==='reset-password'&&post){
        const id=field(input.id,24)
        const owner=await sql("SELECT username FROM accounts WHERE id=? AND role='owner'").get(id)
        check(owner,'Owner not found',404)
        const password=randomBytes(15).toString('base64url'),salt=random()
        const hash=await derive(password,salt,64)
        await sql('UPDATE accounts SET password=?,salt=? WHERE id=?').run(hash,salt,id)
        await sql('DELETE FROM sessions WHERE account=?').run(id)
        return {username:owner.username,password}
      }
      if(route==='access'&&post){
        const id=field(input.id,24)
        await sql("UPDATE accounts SET enabled=? WHERE id=? AND role='owner'").run(input.enabled===true?1:0,id)
        await sql('DELETE FROM sessions WHERE account=? AND account<>?').run(id,current.id)
        return true
      }
      check(false,'Owner login required',403)
    }
    check(!['owners','access','reset-password','invite','business'].includes(route),'Platform access required.',403)
    if(route==='design'&&post){
      const value=design(input)
      await sql('UPDATE accounts SET design=? WHERE id=?').run(JSON.stringify(value),current.id)
      return profile({...current,design:JSON.stringify(value)})
    }
    check(current.design,'Finish organisation setup first.',403)
    if(route==='sheets'){
      if(post){
        if(input.action==='connect'){
          check(validHook(input.hook)&&/^[\w-]{20,150}$/.test(input.sheet)&&/^[a-f0-9]{48}$/.test(input.key),'Check the Sheet and web app URLs.')
          check(await sendSheet({id:current.id,sheet_hook:input.hook,sheet_id:input.sheet,sheet_key:input.key}),'Verification failed. Deploy the copied script as a web app and allow Anyone to access the app.',400)
          try{
            const saved=await sql('UPDATE accounts SET sheet_id=?,sheet_hook=?,sheet_key=? WHERE id=? AND sheet_id IS NULL').run(input.sheet,input.hook,input.key,current.id)
            check(saved.changes,'Disconnect the current sheet first.',409)
          }catch(err){
            if(err.code==='23505'||err.message.includes('UNIQUE constraint'))check(false,'This sheet is already connected.',409)
            throw err
          }
        }else if(input.action==='disconnect'){
          await sql('UPDATE accounts SET sheet_id=NULL,sheet_hook=NULL,sheet_key=NULL WHERE id=?').run(current.id)
          await sql('UPDATE requests SET sheet_pending=NULL WHERE account=? AND sheet_pending IS NOT NULL').run(current.id)
        }else if(input.action==='retry'){
          const pending=await sql('SELECT id FROM requests WHERE account=? AND sheet_pending IS NOT NULL ORDER BY rowid LIMIT 5').all(current.id)
          await Promise.all(pending.map(r=>deliver(sql,current.id,r.id)))
        }else check(false)
      }
      const link=await sql('SELECT sheet_id FROM accounts WHERE id=?').get(current.id)
      const count=await sql('SELECT count(*) AS n FROM requests WHERE account=? AND sheet_pending=?').get(current.id,link.sheet_id)
      return {sheet:link.sheet_id,pending:Number(count.n)}
    }
    if(route==='members'&&!post){
      const refresh=url.searchParams.has('since') && db.listVersion
      const version=refresh ? await db.listVersion(current.id)+'-'+new Date().toDateString() : null
      if(version && url.searchParams.get('since')===version)return {version}
      const rows=await sql('SELECT id,form,ticket,status,NULL AS issued FROM requests WHERE account=? ORDER BY rowid DESC').all(current.id)
      const members=rows.map(row=>member(row))
      return refresh?{version,members}:members
    }
    const id=post?input.memberId:url.searchParams.get('id')
    check(typeof id==='string','Unknown request',404)
    const find=async()=>member(await sql('SELECT * FROM requests WHERE account=? AND id=?').get(current.id,id))
    if(route==='member'&&!post)return find()
    if(post && ['approve','reject','delete'].includes(route)){
      if(route==='delete'){
        const result=await sql('DELETE FROM requests WHERE account=? AND id=?').run(current.id,id)
        check(result.changes,'Application not found',404)
        return true
      }
      if(route==='approve'&&input.version!==digest(current.design)){
        await find()
        check(false,'Your design changed. Refresh before approval.',409)
      }
      return member(await sql('UPDATE requests SET status=?,issued=? WHERE account=? AND id=? RETURNING *').get(route==='approve'?'APPROVED':'REJECTED',route==='approve'?current.design:null,current.id,id))
    }
    check(false,'Unknown request',404)
  }
  async function middleware(req,res,next){
    if(!req.url.startsWith('/api/'))return next()
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    try{
      const data=await handle(req,res)
      if(data?.role==='owner' && data.design)data.version=digest(JSON.stringify(data.design))
      res.end(JSON.stringify(data))
    }catch(err){
      res.statusCode=err.status||500
      if(!err.status)console.error(err)
      res.end(JSON.stringify({error:err.status?err.message:'Request failed'}))
    }
  }
  async function initialisePlatform(password){
    if(await sql("SELECT 1 FROM accounts WHERE role='platform'").get())return
    if(!password || password.length>160 || password.trim().length<20)throw new Error('Set CM_INITIAL_PASSWORD to a private password of at least 20 characters for the first start.')
    try{await provision('rangzip','platform',password.trim())}
    catch(error){if(error.status!==409 || !await sql("SELECT 1 FROM accounts WHERE role='platform'").get())throw error}
  }
  return {middleware,provision,initialisePlatform,close:()=>db.close()}
}
