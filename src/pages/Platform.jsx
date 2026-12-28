import {useEffect,useState} from 'react'
import {api} from '../services/workspace'
import {UserPlus,Copy} from 'lucide-react'

export default function Platform(){
  const [owners,list]=useState([])
  const [username,type]=useState('')
  const [created,show]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,report]=useState('')
  const [copied,copy]=useState(false)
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
  return <section className="portal-narrow org-setup">
    <small>RangZip · Platform admin</small>
    <h1>Owner accounts</h1>
    <p>Create a separate login for each organisation. Owners set their name and card design on first sign-in.</p>
    {created?.code?<div className="portal-box issued-login">
      <strong>Private owner invitation</strong>
      <p>Send this code to one owner only. It works once.</p>
      <code style={{overflowWrap:'anywhere'}}>{created.code}</code>
      <button className="cm-btn primary" onClick={async()=>{
        try{await navigator.clipboard.writeText(login+'?signup\nInvite code: '+created.code);copy(true)}
        catch{report('Copy the code above and open Create account from Admin login.')}
      }}>{copied?'Copied':'Copy signup link and code'}</button>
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
    <h2>Organisations · {owners.length}</h2>
    {!owners.length&&<p>New owner accounts will appear here.</p>}
    {owners.map(o=><div className="org-row" key={o.id}>
      <div><strong>{o.brand || o.username}</strong><p>{o.username} · {!o.enabled?'Paused':o.brand?'Active':'Setup pending'}</p></div>
      <div className="org-actions">
        <button className="cm-btn" disabled={busy||!!created} onClick={()=>{if(confirm('Replace the password and sign out '+o.username+' on all devices?'))update('reset-password',{id:o.id})}}>Reset password</button>
        <button className="cm-btn" disabled={busy||!!created} onClick={()=>{if(confirm((o.enabled?'Pause access for ':'Restore access for ')+o.username+'?'))update('access',{id:o.id,enabled:!o.enabled})}}>{o.enabled?'Pause':'Restore'}</button>
      </div>
    </div>)}
  </section>
}
