import {useRef,useState} from 'react'
import {Download, Save, RotateCcw} from 'lucide-react'
import {Pass} from './Pass'
import {useNavigate} from 'react-router-dom'
import {saveOrganisation} from '../../services/workspace'

import {selectedDesign} from './design'

export default function Designer({setup=false}){
  const navigate=useNavigate()
  const [step,setStep]=useState(setup?1:2)
  const [working,busy]=useState(false)
  const [design,setDesign]=useState(selectedDesign)
  const [message,notify]=useState('')
  const svg=useRef(null)
  const file=useRef(null)
  function change(fields){
    setDesign(d=>({...d,...fields}))
    notify('')
  }
  async function save(){
    if(!design.brand.trim() || !design.plan.trim())return notify('Enter a name and card title.')
    busy(true)
    try{
      const {brand,plan,pattern,color,logo,askSeat,askGuardian}=design
      await saveOrganisation({brand,plan,pattern,color,logo,askSeat,askGuardian})
      navigate('/admin',{replace:true})
    }catch(err){notify(err.message)}
    finally{busy(false)}
  }
  async function upload(e){
    const image=e.target.files[0]
    if(!image)return
    e.target.value=''
    if(!['image/jpeg','image/png','image/webp'].includes(image.type)||image.size>1500000){
      notify('Choose a PNG, JPG or WebP up to 1.5 MB.')
      return
    }
    busy(true)
    try{
      const bitmap=await createImageBitmap(image)
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=112
      const scale=112/Math.max(bitmap.width,bitmap.height)
      const w=bitmap.width*scale,h=bitmap.height*scale
      canvas.getContext('2d').drawImage(bitmap,(112-w)/2,(112-h)/2,w,h)
      bitmap.close()
      const logo=canvas.toDataURL('image/webp',.8)
      if(!logo.startsWith('data:image/webp;') || logo.length>16000) throw new Error()
      change({logo})
    }catch{notify('Try a smaller PNG or JPG logo.')}finally{busy(false)}

  }
  function download(){
    const sample=svg.current.cloneNode(true)
    sample.removeAttribute('style')
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sample)],{type:'image/svg+xml'}))
    const link=document.createElement('a')
    link.href=url
    link.download='CardMaker-sample.svg'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),10000)
    notify('Sample SVG prepared.')
  }
  if(step===1)return <section className="portal-narrow org-setup">
    <small>Workspace setup · 1 of 2</small>
    <h1>What’s your organisation called?</h1>
    <p>This name appears on your cards, admission form and QR poster.</p>
    <form className="portal-box cm-fields" onSubmit={e=>{e.preventDefault();if(design.brand.trim())setStep(2)}}>
      <label>Organisation name<input required maxLength="40" placeholder="Enter the name members recognise" value={design.brand} onChange={e=>change({brand:e.target.value})}/></label>
      <button className="cm-btn primary" disabled={!design.brand.trim()}>Continue to card design →</button>
    </form>
  </section>
  return <section className="cm-block cm-wrap" id="designer">
    <small>{setup?'Workspace setup · 2 of 2':'Card studio'}</small>
    <h2>{setup?'Finalise your card':design.brand}</h2>
    <div className="cm-editor">
      <div className="cm-preview">
        <Pass data={{...design,brand:design.brand || 'Organisation'}} svgRef={svg}/>
        <p>Preview · Member details come from the admission form</p>
      </div>
      <div className="cm-fields">
        <label>Organisation name<input maxLength="40" value={design.brand} onChange={e=>change({brand:e.target.value})}/></label>
        <label>Card title<input maxLength="22" value={design.plan} onChange={e=>change({plan:e.target.value})}/></label>
        <div className="cm-row">
          <label>Pattern<select value={design.pattern} onChange={e=>change({pattern:e.target.value})}>{['Orbit','Wave','Ribbon'].map(v=><option key={v}>{v}</option>)}</select></label>
          <label>Colour<input type="color" value={design.color} onChange={e=>change({color:e.target.value})}/></label>
        </div>
        <div className="cm-row">
          <button onClick={()=>file.current.click()}>{design.logo?'Replace':'Upload'} logo</button>
          <input hidden ref={file} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload}/>
          <button onClick={()=>{setDesign({...selectedDesign(),brand:setup?design.brand:selectedDesign().brand});notify('Preview reset. Save to keep this change.')}}><RotateCcw size={15}/> Reset</button>
        </div>
        <fieldset className="org-options">
          <legend>Extra fields on your admission form</legend>
          <label><input type="checkbox" checked={!!design.askSeat} onChange={e=>change({askSeat:e.target.checked})}/> Seat number</label>
          <label><input type="checkbox" checked={!!design.askGuardian} onChange={e=>change({askGuardian:e.target.checked})}/> Parent or guardian name</label>
        </fieldset>
        <div className="cm-row">
          <button className="cm-btn primary" disabled={working} onClick={save}><Save size={16}/> {working?'Saving…':setup?'Finalise & open dashboard':'Save design'}</button>
          <button className="cm-btn" onClick={download}><Download size={16}/> Sample SVG</button>
        </div>
        <p role="status">{message || 'This design applies to new approvals. Previously issued cards keep their original design.'}</p>
      </div>
    </div>
  </section>
}
