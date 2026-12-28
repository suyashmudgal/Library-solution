import {Navigate,useLocation} from 'react-router-dom'
import {useAccount} from '../services/workspace'

export default function AdminAuthGuard({children}){
  const user=useAccount()
  const location=useLocation()
  if(user===undefined)return null
  if(!user)return <Navigate to="/admin/login" state={{from:location}} replace/>
  if(user.role==='platform')return location.pathname==='/platform'?children:<Navigate to="/platform" replace/>
  if(!user.design)return location.pathname==='/admin/setup'?children:<Navigate to="/admin/setup" replace/>
  if(['/platform','/admin/setup'].includes(location.pathname))return <Navigate to="/admin" replace/>
  return children
}
