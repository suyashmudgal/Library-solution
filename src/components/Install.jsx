import {useState} from 'react'
import {Smartphone} from 'lucide-react'
import Modal from './Modal'
import {promptInstall} from '../install'

export default function Install(){
  const [help,show]=useState(false)
  const [done,finish]=useState(false)
  if(done || matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null
  async function install(){
    try{
      if(await promptInstall()){finish(true);return}
    }catch{ /* Browser menu remains available. */ }
    show(true)
  }
  return <>
    <button type="button" className="install-action" onClick={install}><Smartphone size={18}/>Add to Home Screen</button>
    <Modal isOpen={help} onClose={()=>show(false)} title="Add to Home Screen" maxWidth="max-w-md">
      <div className="install-help">
        <img src="/passkite-192.png" width="60" alt=""/>
        <strong>Android · Chrome</strong>
        <p>Tap ⋮ → Add to Home screen → Install or Create shortcut.</p>
        <strong>iPhone · Safari</strong>
        <p>Tap Share → Add to Home Screen. Turn on Open as Web App if available, then tap Add.</p>
        <p>Use the published HTTPS site on your phone. A computer’s local preview address won’t open on another device.</p>
        <button type="button" className="cm-btn primary" onClick={()=>show(false)}>Got it</button>
      </div>
    </Modal>
  </>
}
