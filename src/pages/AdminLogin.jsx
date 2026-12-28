import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import {ArrowRight, Eye, EyeOff, LockKeyhole} from 'lucide-react'
import {Pass} from '../components/landing/Pass'
import {blank} from '../components/landing/design'
import { api, loginAdmin, useAccount } from '../services/workspace';
import Install from '../components/Install'

export default function AdminLogin() {
  const [show,reveal] = useState(false);
  const account=useAccount();
  const location = useLocation();
  const navigate=useNavigate()
  const [signup,setSignup]=useState(new URLSearchParams(location.search).has('signup'))
  const [code,setCode]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('invite')||'')
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const from = location.state?.from?.pathname || '/admin';

  if(account && signup)return <section className="portal-narrow"><h1>Already signed in</h1><p>Open this private invitation in a separate browser or sign out first. Share it only with the intended owner.</p><Link to="/admin">Return to dashboard</Link></section>
  if(account) return <Navigate to={account.role==='platform'?'/platform':account.design?from:'/admin/setup'} replace/>
  async function handleLogin(e){
    e.preventDefault()
    setIsLoading(true)
    try{
      if(signup){
        await api('signup',{username,password,code})
        navigate('/admin/login',{replace:true})
        setSignup(false)
        setCode('')
      }
      await loginAdmin(username,password)
    }
    catch(err){setError(err.message);setIsLoading(false)}
  }
  return <section className="cm-wrap login-layout">
    <div className="login-art">
      <small>CardMaker for businesses</small>
      <h1>Every membership<br/>starts here.</h1>
      <div><Pass data={{...blank,brand:'Your organisation'}}/></div>
    </div>
    <form className="portal-box login-form" onSubmit={handleLogin}>
      <LockKeyhole className="portal-icon"/>
      <h1>{signup?'Create owner account':'Admin login'}</h1>
      <p>{signup?'Enter your private RangZip invite and choose your login details.':'Sign in to manage your organisation and cards.'}</p>
      {signup&&<label>Invite code<input required autoCapitalize="none" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)}/></label>}
      <label>Username<input autoCapitalize="none" spellCheck={false} autoComplete="username" placeholder="Enter your username" value={username} onChange={e=>setUsername(e.target.value)} required/></label>
      <label htmlFor="password">Password</label>
      <div className="password-field">
        <input id="password" type={show?'text':'password'} autoComplete={signup?'new-password':'current-password'} minLength={signup?12:1} required placeholder={signup?'At least 12 characters':'Enter your password'} value={password} onChange={e=>setPassword(e.target.value)}/>
        <button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>reveal(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="cm-btn primary" disabled={isLoading}>{isLoading?'Please wait…':signup?'Create account':'Sign in'} <ArrowRight size={18}/></button>
      <button type="button" className="cm-btn" disabled={isLoading} onClick={()=>{setSignup(!signup);setError('');setPassword('')}}>{signup?'Already registered? Sign in':'Have an invite? Create account'}</button>
      <Install/>
      <Link to="/status">Member? Check your application</Link>
    </form>
  </section>
}
