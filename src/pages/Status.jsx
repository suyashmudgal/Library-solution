import {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {Search} from 'lucide-react'
import {getMembershipById} from '../services/workspace'

export default function Status(){
  const [code,type]=useState('')
  const [error,report]=useState('')
  const [busy,wait]=useState(false)
  const navigate=useNavigate()
  async function search(e){
    e.preventDefault()
    const key=code.trim()
    if(!/^[a-f0-9]{40}$/.test(key))return report('Enter the private code from your application page.')
    wait(true)
    try{
      await getMembershipById(key)
      navigate('/application-submitted?memberId='+key)
    }catch{report('Could not find that application. Check your code and connection.')}
    finally{wait(false)}
  }
  return <section className="portal-narrow lookup">
    <small>Member portal</small><h1>Check your application</h1>
    <p>Paste the private code shown after you applied, or open your saved application link.</p>
    <form className="portal-box" onSubmit={search}>
      <label htmlFor="query">Private application code</label>
      <div className="search-line">
        <input id="query" required autoCapitalize="none" value={code} onChange={e=>{type(e.target.value);report('')}}/>
        <button className="cm-btn primary" disabled={busy}><Search size={17}/>{busy?'Checking…':'Check status'}</button>
      </div>
      {error&&<p role="alert">{error}</p>}
    </form>
  </section>
}
