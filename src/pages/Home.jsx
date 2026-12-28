import {useState,useEffect,useRef} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,Menu,X,ScanLine,ClipboardCheck,IdCard,Plus,Mail} from 'lucide-react'
import ThemeToggle from '../components/ThemeToggle'
import {Pass} from '../components/landing/Pass'
import {presets} from '../components/landing/presets'

const nav=[['Industries','use-cases'],['How it works','how-it-works'],['FAQs','features']]
const steps=[
  [ScanLine,'Apply by QR','Members scan the reception poster or open the admission link to submit their details.'],
  [ClipboardCheck,'Review applications','Check the plan, fee and admission details, then approve or reject each request.'],
  [IdCard,'Issue a digital card','Approved members can check validity, download their card as a PDF or print a copy.']
]
const faq=[
  ['Where do I apply for membership?','Use the QR code or admission link from your organisation.'],
  ['How do I choose a card design?','Sign in as an administrator and open Card studio. Set your organisation name and logo, then finalise the design before opening your dashboard.'],
  ['Can I register my business online?','Business onboarding is currently by enquiry. Email RangZip with your business type and membership needs to discuss setup.'],
  ['How do I get my card after approval?','Open Check status, look up your application and open the approved card. You can save it as a PDF or print it.']
]
const email='rangzipstudio@gmail.com'
function Brand(){
  return <a className="cm-brand" href="#top"><img src="/membit.svg" alt="" width="37"/><span className="membit-type">Membit</span></a>
}
export default function Home(){
  const [open,menu]=useState(false)
  const [index,setIndex]=useState(1)
  const [raised,lift]=useState(false)
  const gesture=useRef(null)
  const moved=useRef(false)
  function choose(n){
    setIndex((n+presets.length)%presets.length)
    lift(n===index?!raised:true)
  }
  function start(e){
    if(!e.isPrimary||e.button!==0)return
    moved.current=false
    gesture.current={x:e.clientX,y:e.clientY,id:e.pointerId}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function drag(e){
    const g=gesture.current
    if(!g||e.pointerId!==g.id)return
    const dx=e.clientX-g.x
    if(!moved.current&&(Math.abs(dx)<7||Math.abs(dx)<Math.abs(e.clientY-g.y)))return
    moved.current=true
    const stage=e.currentTarget.parentElement
    stage.classList.add('dragging')
    stage.style.setProperty('--pull',Math.max(-100,Math.min(100,dx*.6))+'px')
  }
  function finish(e){
    const g=gesture.current
    if(!g||e.pointerId!==g.id)return
    gesture.current=null
    const stage=e.currentTarget.parentElement
    stage.classList.remove('dragging')
    stage.style.removeProperty('--pull')
    const dx=e.clientX-g.x
    if(e.type==='pointerup'&&moved.current&&Math.abs(dx)>34)choose(index-Math.sign(dx))
  }
  const {hash}=useLocation()
  useEffect(()=>{
    if(hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0,0)
  },[hash])
  const links=nav.map(([text,id])=><a key={id} href={'#'+id} onClick={()=>menu(false)}>{text}</a>)
  return <div className="cm" id="top" onKeyDown={e=>{if(e.key==='Escape')menu(false)}}>
    <header className="cm-header">
      <div className="cm-wrap cm-bar">
        <Brand/>
        <nav>{links}<Link to="/status">Check status</Link></nav>
        <div className="cm-tools">
          <ThemeToggle/>
          <Link to="/admin/login" className="cm-login">Admin login <ArrowUpRight size={16}/></Link>
          <button className="cm-menu" aria-label="Navigation" aria-expanded={open} onClick={()=>menu(!open)}>{open?<X/>:<Menu/>}</button>
        </div>
      </div>
      {open&&<nav className="cm-drawer">{links}<Link to="/admin">Admin login</Link><Link to="/status">Check status</Link></nav>}
    </header>
    <section className="cm-hero">
      <div className="cm-intro">
        <div className="cm-eyebrow"><i/> Digital membership platform</div>
        <h1>Membership cards,<br/><span>made personal.</span></h1>
        <p>Scan your organisation’s QR, submit your details and download your digital card once approved.</p>
        <div className="cm-actions">
          <Link className="cm-btn primary" to="/admin/login">Owner login <ArrowRight size={18}/></Link>
          <Link className="cm-btn" to="/status"><ScanLine size={18}/> Check status</Link>
        </div>
      </div>
      <div className={'cm-stage'+(raised?' raised':'')} role="region" aria-label="Card designs" onKeyDown={e=>{
        if(e.key==='Escape')lift(false)
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
          e.preventDefault()
          const next=(index+(e.key==='ArrowRight'?1:-1)+presets.length)%presets.length
          choose(next)
          e.currentTarget.children[next].focus({preventScroll:true})
        }
      }}>
        {presets.map((data,n)=>{
          const slot=(n-index+presets.length+2)%presets.length-2
          return <button key={data.type} className="cm-card" data-slot={slot}
            tabIndex={slot===0?0:-1} aria-hidden={Math.abs(slot)>1}
            aria-label={data.brand+(slot===0?(raised?' · Lower card':' · Lift card'):' · Preview')}
            onPointerDown={start} onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
            onClick={e=>{if(!e.detail||!moved.current)choose(n)}}>
            <Pass data={data}/>
          </button>
        })}
      </div>
      <p className="deck-hint" aria-live="polite">{presets[index].brand} · {index+1} / {presets.length} &nbsp; ↔ Swipe or drag</p>
      <div className="cm-industries cm-wrap" id="use-cases">
        {presets.map(({type,Icon},i)=><button key={type} aria-pressed={index===i} onClick={()=>choose(i)}><Icon size={19}/>{type}</button>)}
      </div>
    </section>
    <section className="cm-block cm-wrap" id="how-it-works">
      <small>How it works</small>
      <h2>From admission to access.</h2>
      <div className="cm-steps">{steps.map(([Icon,title,copy],i)=><article key={title}>
        <div><Icon size={28}/> 0{i+1}</div><h3>{title}</h3><p>{copy}</p>
      </article>)}</div>
      <div className="cm-admit"><span>Have an admission link?</span><Link to="/register">How to apply <ArrowUpRight size={17}/></Link></div>
    </section>

    <section className="cm-block cm-wrap cm-faq" id="features">
      <div><small>FAQs</small><h2>Questions?</h2></div>
      <div>{faq.map(([q,a])=><details key={q}><summary>{q}<Plus size={19}/></summary><p>{a}</p></details>)}</div>
    </section>
    <footer><div className="cm-wrap">
      <div className="cm-contact"><h2>Bring Membit to your business.</h2><a className="cm-btn primary" href={'mailto:'+email}><Mail size={17}/>{email}</a></div>
      <div className="cm-bottom"><Brand/><Link to="/status">Check status</Link><Link to="/admin">Admin login</Link>
      <div>Created by the team at <a href="https://rangzip-studio.cloudlessburl3.chatgpt.site/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2" aria-label="RangZip Studio (opens in a new tab)"><img loading="lazy" decoding="async" fetchPriority="low" src="/rangzip.png" width="42" height="42" alt=""/> <strong>RangZip</strong></a></div></div>
    </div></footer>
  </div>
}
