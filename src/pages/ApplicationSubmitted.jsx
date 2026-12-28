import {useEffect,useState,useRef} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {Clock3,CheckCircle2,XCircle,Download,Printer,Share2,RefreshCw} from 'lucide-react'
import {getMembershipById,subscribeToMembershipUpdates} from '../services/workspace'
import {downloadCardAsPdf} from '../utils/cardUtils'
import MembershipCard from '../components/MembershipCard'

export default function ApplicationSubmitted({id}){
  const [query]=useSearchParams()
  const memberId=id || query.get('memberId')
  return <Request key={memberId} memberId={memberId} showReceipt={!id?.startsWith('MEM')}/>
}

function Request({memberId,showReceipt}){
  const [member,setMember]=useState(null)
  const [error,setError]=useState('')
  const [message,notify]=useState('')
  const [busy,setBusy]=useState(false)
  const [revision,refresh]=useState(0)
  const [checking,check]=useState(false)
  const card=useRef(null)
  const approved=member?.status==='APPROVED'
  const rejected=member?.status==='REJECTED'
  useEffect(()=>{
    if(!memberId) return
    let disposed=false,loading=false,timer,misses=0
    async function sync(){
      if(disposed || loading || document.hidden) return
      loading=true
      clearTimeout(timer)
      check(true)
      let retry=true
      try{
        const result=await getMembershipById(memberId)
        if(disposed)return
        if(!result || (result.memberId!==memberId && result.ticket!==memberId)){
          misses++
          setError(misses<4?'Waiting for the latest status…':'Request not found. Check your member ID or try again.')
          retry=misses<4
        }else{
          misses=0
          setMember(result)
          setError('')
          retry=result.status==='PENDING'
        }
      }catch{
        if(!disposed)setError('Unable to check the latest status. Retrying…')
      }finally{
        loading=false
        if(!disposed){
          check(false)
          if(retry)timer=setTimeout(sync,6000)
        }
      }
    }
    sync()
    const unsubscribe=subscribeToMembershipUpdates(sync)
    document.addEventListener('visibilitychange',sync)
    window.addEventListener('online',sync)
    return ()=>{
      disposed=true
      clearTimeout(timer)
      unsubscribe()
      document.removeEventListener('visibilitychange',sync)
      window.removeEventListener('online',sync)
    }
  },[memberId,revision])

  async function download(){
    if(!approved || !card.current)return
    setBusy(true)
    try{
      await downloadCardAsPdf(card.current,member.memberId)
      notify('Your PDF download has started.')
    }catch{notify('Could not prepare the PDF. Please try again or use Print.')}
    finally{setBusy(false)}
  }
  async function share(){
    const url=location.origin+'/card/'+encodeURIComponent(member.ticket)
    try{
      if(navigator.share)await navigator.share({title:'Membership card',url})
      else {await navigator.clipboard.writeText(url);notify('Card link copied.')}
    }catch(err){if(err.name!=='AbortError')notify('Unable to share this link.')}
  }
  const Icon=approved?CheckCircle2:rejected?XCircle:Clock3
  return <section className="portal-narrow request">
    <small>Member portal {member && ' · '+member.memberId}</small>
    <div aria-live="polite">
      <h1>{approved?'Your card is ready':rejected?'Application declined':member?'Under review':checking?'Checking status…':'Application status'}</h1>
      {error && <p role="alert">{error}</p>}
      {!memberId && <p>Enter your private code on the status page.</p>}
    </div>
    {member && <>
      {showReceipt && !approved && <div className="receipt-note no-print">
        <strong>Application received · Save your private code</strong>
        <p style={{overflowWrap:'anywhere'}}>{member.ticket}</p>
        <button className="cm-btn" onClick={async()=>{
          try{await navigator.clipboard.writeText(location.href);notify('Private status link copied.')}
          catch{notify('Bookmark this page to check your status later.')}
        }}>Copy status link</button>
        <p role="status">{message}</p>
      </div>}
      <div className="progress-steps no-print"><b>01 &nbsp; Details</b><b>02 &nbsp; Review</b>{approved?<b>03 &nbsp; Card</b>:<span>03 &nbsp; Card</span>}</div>
      <div className="portal-box">
        <div className="decision no-print">
          <Icon size={26}/>
          <div><strong>{member.name}</strong><p>{approved?'Approved · Your digital membership card is available below.':rejected?'Contact reception to check your details before applying again.':'Complete payment offline at reception. This page updates automatically and shows Download PDF after approval.'}</p></div>
        </div>
        {approved && <>
          <MembershipCard member={member} ref={card}/>
          <div className="cm-actions no-print">
            <button className="cm-btn primary" onClick={download} disabled={busy}><Download size={17}/>{busy?'Preparing…':'Download PDF'}</button>
            <button className="cm-btn" onClick={()=>window.print()}><Printer size={17}/> Print</button>
            <button className="cm-btn" onClick={share}><Share2 size={17}/> Share</button>
          </div>
          <p className="no-print">Print on A4 at 100% (Actual size). Trim to the marks for an 85.6 × 53.98 mm card.</p>
          <p role="status">{message}</p>
        </>}
      </div>
    </>}
    <div className="request-tools no-print">
      <Link to="/status">Find another application</Link>
      {memberId && !approved && <button disabled={checking} onClick={()=>refresh(n=>n+1)}><RefreshCw size={15}/>{checking?'Checking…':'Refresh'}</button>}
    </div>
  </section>
}
