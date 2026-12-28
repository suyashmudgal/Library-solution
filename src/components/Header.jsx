import {Link, NavLink, useLocation} from 'react-router-dom'
import {ArrowUpRight,ClipboardList,PanelsTopLeft,QrCode} from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import {useAccount, logoutAdmin} from '../services/workspace'

export default function Header(){
  const {pathname}=useLocation()
  const account=useAccount()
  const admin=account?.role==='owner' && account.design && pathname.startsWith('/admin')
  const privatePage=account && (pathname.startsWith('/admin')||pathname==='/platform')
  return <header className="cm-header no-print">
    <div className="cm-wrap cm-bar">
      <Link className="cm-brand" to={privatePage?'/admin':'/'}><img width="36" alt="" src="/membit.svg"/><span className="membit-type">Membit</span></Link>
      <div className="cm-tools">
        <ThemeToggle/>
        {privatePage?<button className="cm-login" onClick={()=>logoutAdmin()}>Sign out</button>:<Link className="cm-login" to={admin?'/admin':pathname==='/admin/login'?'/status':'/admin'}>
          {admin?'Dashboard':pathname==='/admin/login'?'Check status':'Admin login'} <ArrowUpRight size={15}/>
        </Link>}
      </div>
    </div>
    {(!privatePage||admin) && <nav className={'portal-tabs cm-wrap'+(admin?' owner-nav':'')}>
      {(admin?[['/admin','Applications'],['/admin/designer','Card studio'],['/admin/qr','Admission QR']]:
        [['/','Home'],['/register','Admission'],['/status','Check status']]).map(([path,label])=>
        <NavLink key={path} end to={path} className={pathname==='/join' && path==='/register'?'active':undefined}>
          {admin && (path==='/admin'?<ClipboardList/>:path==='/admin/qr'?<QrCode/>:<PanelsTopLeft/>)}{label}
        </NavLink>)}
    </nav>}
  </header>
}
