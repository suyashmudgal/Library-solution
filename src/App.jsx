import './pages/home.css';
import './pages/portal.css';
import './pages/mobile.css';
import {restoreAccount,useAccount} from './services/workspace';
import './pages/owners.css'
import {lazy, Suspense, useEffect,useState} from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';

// Pages
import Home from './pages/Home';
const Platform = lazy(()=>import('./pages/Platform'))
const Register = lazy(() => import('./pages/Register'));
const Join = lazy(() => import('./pages/Join'));
const ApplicationSubmitted = lazy(() => import('./pages/ApplicationSubmitted'));
const Status = lazy(() => import('./pages/Status'));
const Card = lazy(() => import('./pages/Card'));
import Designer from './components/landing/Designer'
const Admin = lazy(() => import('./pages/Admin'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminQrPoster = lazy(() => import('./pages/AdminQrPoster'));
import AdminAuthGuard from './components/AdminAuthGuard';
import { ThemeProvider } from './context/ThemeContext';

function Shell() {
  const {pathname} = useLocation();
  const user=useAccount()
  const needsSession=/^\/(admin(?:\/|$)|platform\/?$|card\/MEM)/i.test(pathname)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    if(needsSession&&user===undefined)restoreAccount().catch(()=>fail(true))
  },[needsSession,user])
  const home = pathname === '/';
  useEffect(() => { if (!home) window.scrollTo(0,0) }, [pathname,home]);
  if(needsSession&&user===undefined)return <div className="p-8" role="status">{failed?<button onClick={()=>window.location.reload()}>Connection interrupted. Tap to retry.</button>:'Opening CardMaker…'}</div>
  return (
        <div className={home ? "" : "cm portal"}>
          {!home && <Header />}
        <main className="flex-1 flex flex-col">
          <Suspense fallback={<div className="m-auto p-10" role="status">Loading…</div>}>
          <Routes key={user?.id || 'guest'}>
            <Route path="/platform" element={<AdminAuthGuard><Platform/></AdminAuthGuard>}/>
            <Route path="/admin/setup" element={<AdminAuthGuard><Designer setup/></AdminAuthGuard>}/>
            <Route path="/join/:org" element={<Join/>}/>
            <Route path="/demo/*" element={<Navigate to="/admin/login" replace/>}/>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<Register />} />
            {/* Direct QR scan entry route */}
            <Route path="/join" element={<Join />} />
            <Route path="/application-submitted" element={<ApplicationSubmitted />} />
            <Route path="/status" element={<Status />} />
            <Route path="/card/:memberId" element={<Card />} />
            {/* Protected Admin routes */}
            <Route
              path="/admin"
              element={
                <AdminAuthGuard>
                  <Admin />
                </AdminAuthGuard>
              }
            />
            <Route
              path="/admin/qr"
              element={
                <AdminAuthGuard>
                  <AdminQrPoster />
                </AdminAuthGuard>
              }
            />
            <Route path="/admin/designer" element={<AdminAuthGuard><Designer /></AdminAuthGuard>} />
            <Route path="/admin/login" element={<AdminLogin />} />
            {/* Catch-all fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </main>
        {!home && <Footer />}
      </div>
  );
}

export default function App() {
  return <ThemeProvider><Router><Shell /></Router></ThemeProvider>;
}
