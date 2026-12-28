import {useState} from 'react'
import {Sheet} from 'lucide-react'
import Modal from './Modal'
import {api} from '../services/workspace'
import template from '../../google-apps-script/Membit.gs?raw'

function makeKey(){
  return Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')
}

export default function Sheets({owner}){
  const [open,show]=useState(false)
  const [link,save]=useState(null)
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const [url,type]=useState('')
  const [hook,paste]=useState('')
  const [key,rotate]=useState(makeKey)
  const [copied,copy]=useState(false)
  const id=url.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,150})(?:[/?#]|$)/)?.[1]
  const script=id?template.replace('__KEY__',key).replace('__OWNER__',owner.id).replace('__SHEET__',id):''
  async function update(body){
    wait(true)
    report('')
    try{
      const result=await api('sheets',body)
      save(result)
      if(body?.action==='disconnect'){type('');paste('');rotate(makeKey());copy(false)}
    }catch(e){report(e.message||'Check your connection and try again.')}
    finally{wait(false)}
  }
  return <>
    <button className="cm-btn sheets-trigger" onClick={()=>{show(true);update()}}>
      <Sheet size={18}/> Google Sheets {link?.sheet?' · Connected':''}
    </button>
    <Modal isOpen={open} onClose={()=>show(false)} title="Google Sheets" subtitle={owner.design.brand}>
      <div className="cm-fields sheet-settings">
        {link?.sheet?<>
          <strong>Automatic sync is on</strong>
          <a className="portal-link" target="_blank" rel="noreferrer" href={'https://docs.google.com/spreadsheets/d/'+link.sheet+'/edit'}>Open connected sheet ↗</a>
          <p>New applications go to the Membit Admissions tab on submission. Later changes and deletions in Membit do not change this copy.</p>
          <strong>{link.pending} awaiting delivery</strong>
          {link.pending>0&&<button className="cm-btn primary" disabled={busy} onClick={()=>update({action:'retry'})}>Retry up to 5 rows</button>}
          <button className="cm-btn" disabled={busy} onClick={()=>update()}>Refresh status</button>
          <button className="cm-btn" disabled={busy} onClick={()=>{
            if(confirm('Stop future sync and discard pending deliveries? Existing Sheet rows will remain.'))update({action:'disconnect'})
          }}>Disconnect</button>
        </>:link?<>
          <p>Optional · New applications only. Names, phone numbers, membership and offline payment details will be copied to your spreadsheet. Keep it private.</p>
          <label>1. Paste your Google Sheet link
            <input type="url" value={url} placeholder="https://docs.google.com/spreadsheets/d/…" onChange={e=>{type(e.target.value);copy(false)}}/>
          </label>
          <a href="https://sheets.new" target="_blank" rel="noreferrer" className="portal-link">Create a new sheet ↗</a>
          {url&&!id&&<p role="alert">Use the full spreadsheet URL from your browser.</p>}
          {id&&<>
            <strong>2. Connect your Google account once</strong>
            <p>Use a computer or desktop browser mode. Copy the private script, open a new Apps Script project and replace the sample code. Save it. Do not share the script or its key.</p>
            <button className="cm-btn" onClick={async()=>{try{await navigator.clipboard.writeText(script);copy(true)}catch{report('Select the text under Show script and copy manually.')}}}>{copied?'Copied':'Copy private script'}</button>
            <details><summary>Show script</summary><textarea aria-label="Private script" readOnly value={script} onFocus={e=>e.target.select()}/></details>
            <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer" className="portal-link">Open Apps Script ↗</a>
            <p>Deploy → New deployment → Web app. Execute as Me, access Anyone. Authorize with the account that edits this sheet. Only the web app needs this access. Keep the spreadsheet private.</p>
            <label>3. Paste the deployed web app URL
              <input type="url" value={hook} placeholder="https://script.google.com/macros/s/…/exec" onChange={e=>paste(e.target.value)}/>
            </label>
            <p>Keep this page open during setup. Connecting creates the Membit Admissions tab. Use a separate spreadsheet for each business.</p>
            <button className="cm-btn primary" disabled={busy||!hook.trim()} onClick={()=>update({action:'connect',sheet:id,key,hook:hook.trim()})}>Verify and connect</button>
          </>}
        </>:!busy&&<button className="cm-btn" onClick={()=>update()}>Retry</button>}
        {busy&&<p role="status">Checking connection…</p>}
        {error&&<p role="alert">{error}</p>}
      </div>
    </Modal>
  </>
}
