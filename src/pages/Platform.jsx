import {useEffect,useState} from 'react'
import {api} from '../services/workspace'
import {UserPlus,Copy} from 'lucide-react'
const categories=['Library','Gym','Coaching','Academy','Club','Other','Unclassified']

export default function Platform(){
  const [owners,list]=useState([])
  const [username,type]=useState('')
  const [created,show]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,report]=useState('')
  const [copied,copy]=useState(false)
  const [filter,choose]=useState('All')
  const [search,find]=useState('')
  const accounts=owners.filter(o=>!o.username.startsWith('invite-'))
  const active=accounts.filter(o=>o.enabled&&o.brand)
  const visible=owners.filter(o=>(filter==='All'||(!o.username.startsWith('invite-')&&o.category===filter))&&
    (o.username+' '+(o.brand||'')).toLowerCase().includes(search.toLowerCase().trim()))
  const login=location.origin+'/admin/login'
  useEffect(()=>{api('owners').then(list).catch(e=>report(e.message))},[])
  async function update(path,body){
    setBusy(true)
    report('')
    try{
      const data=await api(path,body)
      if(['invite','owners','reset-password'].includes(path)){show(data);type('');copy(false);window.scrollTo(0,0)}
      list(await api('owners'))
    }catch(err){report(err.message)}
    finally{setBusy(false)}
  }
  return <section className="cm-wrap org-setup business-hub">
    <small>RangZip · Platform admin</small>
    <h1>Business overview</h1>
    <div className="biz-grid">
      {[['Owner accounts',accounts.length],['Connected',active.length],['Marked sold',accounts.filter(o=>o.sold).length],['Invites',owners.length-accounts.length]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}
    </div>
    <p>Connected means setup is complete and access is enabled. Mark each sale manually after your agreement.</p>
    <div className="biz-types">{['All',...categories].map(c=><button key={c} aria-pressed={filter===c} onClick={()=>choose(c)}>
      {c} <b>{active.filter(o=>c==='All'||o.category===c).length}</b>
    </button>)}</div>
    <h2>Give owner access</h2>
    {created?.code?<div className="portal-box issued-login">
      <strong>Private owner invitation</strong>
      <p>Send this code to one owner only. It works once.</p>
      <code style={{overflowWrap:'anywhere'}}>{created.code}</code>
      <button className="cm-btn primary" onClick={async()=>{
        try{await navigator.clipboard.writeText(login+'?signup#invite='+created.code);copy(true)}
        catch{report('Copy the code above and open Create account from Admin login.')}
      }}>{copied?'Copied':'Copy private signup link'}</button>
      <button className="cm-btn" onClick={()=>show(null)}>Done</button>
    </div>:created?<div className="portal-box issued-login">
      <strong>Save these login details now</strong>
      <p>{login}</p><p>Username · {created.username}</p><p>Password · <code>{created.password}</code></p>
      <p>This password is displayed only once. Share it privately with this owner.</p>
      <button className="cm-btn primary" onClick={async()=>{
        try{await navigator.clipboard.writeText([login,created.username,created.password].join('\n'));copy(true)}
        catch{report('Select and copy the details above.')}
      }}><Copy size={16}/>{copied?'Copied':'Copy login details'}</button>
      <button className="cm-btn" onClick={()=>show(null)}>Done</button>
    </div>:<form className="portal-box cm-fields" onSubmit={e=>{e.preventDefault();update('owners',{username})}}>
      <button type="button" className="cm-btn primary" disabled={busy} onClick={()=>update('invite',{})}>Invite owner to sign up</button>
      <label>Or create a username for them<input required autoComplete="off" autoCapitalize="none" minLength="3" maxLength="48" value={username} placeholder="e.g. central.reading" onChange={e=>type(e.target.value)}/></label>
      <button className="cm-btn primary" disabled={busy}><UserPlus size={18}/> Create owner login</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    <h2>Directory · {visible.length}</h2>
    <div className="cm-fields"><input type="search" aria-label="Find a business" placeholder="Find a business or username" value={search} onChange={e=>find(e.target.value)}/></div>
    {!visible.length&&<p>No matching businesses.</p>}
    {visible.map(o=>o.username.startsWith('invite-')?<div className="org-row" key={o.id}>
      <strong>Invitation · {o.id.slice(-6)} · {o.enabled?'Unused':'Paused'}</strong>
      <button className="cm-btn" disabled={busy} onClick={()=>update('access',{id:o.id,enabled:!o.enabled})}>{o.enabled?'Pause':'Restore'}</button>
    </div>:<div className="org-row" key={o.id}>
      <div><strong>{o.brand || o.username}</strong><p>{o.username} · {!o.enabled?'Paused':o.brand?'Connected':'Setup pending'}</p>
      <p>{o.total} applications · {o.approved} approved · {o.pending} pending</p></div>
      <div className="biz-control">
        <select aria-label={'Business type for '+o.username} value={o.category} disabled={busy} onChange={e=>update('business',{id:o.id,category:e.target.value,sold:!!o.sold})}>{categories.map(c=><option key={c}>{c}</option>)}</select>
        <label><input type="checkbox" checked={!!o.sold} disabled={busy} onChange={e=>update('business',{id:o.id,category:o.category,sold:e.target.checked})}/> Sold</label>
      </div>
      <div className="org-actions">
        <button className="cm-btn" disabled={busy||!!created} onClick={()=>{if(confirm('Replace the password and sign out '+o.username+' on all devices?'))update('reset-password',{id:o.id})}}>Reset password</button>
        <button className="cm-btn" disabled={busy||!!created} onClick={()=>{if(confirm((o.enabled?'Pause access for ':'Restore access for ')+o.username+'?'))update('access',{id:o.id,enabled:!o.enabled})}}>{o.enabled?'Pause':'Restore'}</button>
      </div>
    </div>)}
  </section>
}
