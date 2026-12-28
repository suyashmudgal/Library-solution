import {useState} from 'react'
import {Pass} from './landing/Pass'
import {selectedDesign} from './landing/design'
import Modal from './Modal'

export default function IssueCard({member,onClose,onApprove}){
  const [error,report]=useState('')
  const [busy,setBusy]=useState(false)
  async function issue(){
    setBusy(true)
    try{
      if(await onApprove(member.memberId))onClose()
      else report('Approval was not confirmed. Refresh the dashboard and try again.')
    }finally{setBusy(false)}
  }
  return <Modal isOpen title="Review and issue card" onClose={()=>{if(!busy)onClose()}}>
    <div className="issue-preview">
      <Pass data={selectedDesign()} member={member}/>
      <p>Check the details and confirm you received ₹{member.feePaid} offline. Approval unlocks the member’s card download.</p>
      {error && <p role="alert">{error}</p>}
      <div className="cm-actions">
        <button className="cm-btn" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="cm-btn primary" disabled={busy} onClick={issue}>{busy?'Issuing…':'Approve & issue'}</button>
      </div>
    </div>
  </Modal>
}
