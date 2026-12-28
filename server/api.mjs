import {DatabaseSync} from 'node:sqlite'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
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
  return {brand:field(input.brand,40),plan:field(input.plan,22),pattern:input.pattern,color:input.color,logo,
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

export function createApi(file){
  if(!file){
    const directory=process.env.CM_DATA_DIR || '.cardmaker-private'
    mkdirSync(directory,{recursive:true})
    file=join(directory,'owners.sqlite')
  }
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, role TEXT NOT NULL,
      salt TEXT NOT NULL, password BLOB NOT NULL, design TEXT, enabled INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id), expires INTEGER
    );
    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id), ticket TEXT UNIQUE NOT NULL,
      form TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', issued TEXT
    );
    CREATE INDEX IF NOT EXISTS by_owner ON requests(account);
  `)
  const sql=s=>db.prepare(s)
  async function provision(username,role='owner',password=randomBytes(15).toString('base64url')){
    username=field(username,48).toLowerCase()
    check(/^[a-z0-9][a-z0-9._@-]{2,47}$/.test(username),'Use a username with 3–48 letters, numbers or . _ @ -')
    const salt=random()
    const hash=await derive(password,salt,64)
    const id=random(12)
    const row=sql('INSERT OR IGNORE INTO accounts(id,username,role,salt,password) VALUES (?,?,?,?,?)').run(id,username,role,salt,hash)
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
      for await(const part of req){data+=part;check(data.length<30000)}
      try{input=JSON.parse(data)}catch{check(false)}
      check(input && typeof input==='object')
    }
    const token=req.headers.cookie?.match(/(?:^|; *)cm_owner=([a-f0-9]+)/)?.[1]||''
    const current=sql('SELECT a.* FROM sessions s JOIN accounts a ON a.id=s.account WHERE token=? AND expires>? AND enabled=1').get(digest(token),Date.now())
    const cookie=(value,age)=>res.setHeader('Set-Cookie','cm_owner='+value+'; HttpOnly; Path=/api; SameSite=Strict; Max-Age='+age+(req.socket.encrypted||process.env.CM_HTTPS==='1'?'; Secure':''))
    if(route==='session'&&!post)return profile(current)
    if(route==='login'&&post){
      limit('login'+req.socket.remoteAddress,20)
      const user=sql('SELECT * FROM accounts WHERE username=? AND enabled=1').get(field(input.username,48).toLowerCase())
      const hash=await derive(field(input.password,160),user?.salt||random(),64)
      check(user && timingSafeEqual(hash,user.password),'Incorrect login or inactive account.',401)
      const id=random(32)
      sql('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),digest(token))
      sql('INSERT INTO sessions VALUES (?,?,?)').run(digest(id),user.id,Date.now()+86400000)
      cookie(id,86400)
      return profile(user)
    }
    if(route==='logout'&&post){
      sql('DELETE FROM sessions WHERE token=?').run(digest(token))
      cookie('',0)
      return true
    }
    if(route==='join'){
      const org=sql("SELECT id,design FROM accounts WHERE id=? AND role='owner' AND enabled=1").get(url.searchParams.get('org'))
      check(org?.design,'This admission link is unavailable.',404)
      if(!post)return JSON.parse(org.design)
      limit('join'+req.socket.remoteAddress,40)
      const memberId='MEM'+random(5).toUpperCase(),ticket=random()
      sql('INSERT INTO requests(id,account,ticket,form) VALUES (?,?,?,?)').run(memberId,org.id,ticket,JSON.stringify(application(input,JSON.parse(org.design))))
      return {ticket,memberId}
    }
    if(route==='receipt'&&!post){
      return member(sql('SELECT * FROM requests WHERE ticket=?').get(url.searchParams.get('key')),false)
    }
    check(current,'Please sign in again.',401)
    check(req.headers['x-workspace']===current.id,'Account changed. Please reload.',401)
    if(current.role==='platform'){
      if(route==='owners'&&post)return provision(input.username)
      if(route==='owners')return sql("SELECT id,username,enabled,json_extract(design,'$.brand') brand FROM accounts WHERE role='owner' ORDER BY rowid DESC").all()
      if(route==='reset-password'&&post){
        const id=field(input.id,24)
        const owner=sql("SELECT username FROM accounts WHERE id=? AND role='owner'").get(id)
        check(owner,'Owner not found',404)
        const password=randomBytes(15).toString('base64url'),salt=random()
        const hash=await derive(password,salt,64)
        sql('UPDATE accounts SET password=?,salt=? WHERE id=?').run(hash,salt,id)
        sql('DELETE FROM sessions WHERE account=?').run(id)
        return {username:owner.username,password}
      }
      if(route==='access'&&post){
        const id=field(input.id,24)
        sql("UPDATE accounts SET enabled=? WHERE id=? AND role='owner'").run(input.enabled===true?1:0,id)
        sql('DELETE FROM sessions WHERE account=? AND account<>?').run(id,current.id)
        return true
      }
      check(false,'Owner login required',403)
    }
    check(!['owners','access','reset-password'].includes(route),'Platform access required.',403)
    if(route==='design'&&post){
      const value=design(input)
      sql('UPDATE accounts SET design=? WHERE id=?').run(JSON.stringify(value),current.id)
      return value
    }
    check(current.design,'Finish organisation setup first.',403)
    if(route==='members'&&!post)return sql('SELECT * FROM requests WHERE account=? ORDER BY rowid DESC').all(current.id).map(row=>member(row))
    const id=post?input.memberId:url.searchParams.get('id')
    check(typeof id==='string','Unknown request',404)
    const find=()=>member(sql('SELECT * FROM requests WHERE account=? AND id=?').get(current.id,id))
    if(route==='member'&&!post)return find()
    if(post && ['approve','reject','delete'].includes(route)){
      find()
      if(route==='delete'){
        sql('DELETE FROM requests WHERE account=? AND id=?').run(current.id,id)
        return true
      }
      if(route==='approve')check(input.version===digest(current.design),'Your design changed. Refresh before approval.',409)
      sql('UPDATE requests SET status=?,issued=? WHERE account=? AND id=?').run(route==='approve'?'APPROVED':'REJECTED',route==='approve'?current.design:null,current.id,id)
      return find()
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
    if(sql("SELECT 1 FROM accounts WHERE role='platform'").get())return
    if(!password || password.trim().length<20)throw new Error('Set CM_INITIAL_PASSWORD to a private password of at least 20 characters for the first start.')
    await provision('rangzip','platform',password.trim())
  }
  return {middleware,provision,initialisePlatform,close:()=>db.close()}
}
