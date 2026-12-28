import React, { useState } from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import {ArrowRight, Eye, EyeOff, LockKeyhole} from 'lucide-react'
import {Pass} from '../components/landing/Pass'
import {blank} from '../components/landing/design'
import { loginAdmin, useAccount } from '../services/workspace';
import Install from '../components/Install'

export default function AdminLogin() {
  const [show,reveal] = useState(false);
  const account=useAccount();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const from = location.state?.from?.pathname || '/admin';

  if(account) return <Navigate to={account.role==='platform'?'/platform':account.design?from:'/admin/setup'} replace/>
  async function handleLogin(e){
    e.preventDefault()
    setIsLoading(true)
    try{await loginAdmin(username,password)}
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
      <h1>Admin login</h1>
      <p>Use the login provided by RangZip. On your first visit, you’ll set up your organisation and card.</p>
      <label>Username<input autoCapitalize="none" spellCheck={false} autoComplete="username" placeholder="Enter your username" value={username} onChange={e=>setUsername(e.target.value)} required/></label>
      <label htmlFor="password">Password</label>
      <div className="password-field">
        <input id="password" type={show?'text':'password'} autoComplete="current-password" required placeholder="Enter your password" value={password} onChange={e=>setPassword(e.target.value)}/>
        <button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>reveal(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="cm-btn primary" disabled={isLoading}>{isLoading?'Signing in…':'Sign in'} <ArrowRight size={18}/></button>
      <Install/>
      <Link to="/status">Member? Check your application</Link>
    </form>
  </section>
}
