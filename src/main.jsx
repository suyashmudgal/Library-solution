import './install'
import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/owner-sw.js').catch(console.warn)
}

// A tab may still reference chunks from the previous deploy.
window.addEventListener('vite:preloadError',event=>{
  try{
    const key='cm-last-chunk-reload'
    if(navigator.onLine && Date.now()-Number(sessionStorage.getItem(key))>60000){
      sessionStorage.setItem(key,String(Date.now()))
      event.preventDefault()
      location.reload()
    }
  }catch{/* The error boundary also works when storage is disabled. */}
})

class Recovery extends Component {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed)return this.props.children
    return <main className="cm portal"><section className="portal-narrow" role="alert">
      <h1>Page couldn’t load</h1>
      <p>Check your connection and reopen this page. Unsaved edits may be lost.</p>
      <button className="cm-btn primary" onClick={()=>location.reload()}>Reload page</button>
      <a className="portal-link" href="/">Home</a>
    </section></main>
  }
}
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Recovery><App /></Recovery>
  </StrictMode>,
)
