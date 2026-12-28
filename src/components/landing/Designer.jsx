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
  const [active,select]=useState(1)
  const [sampleName,setSampleName]=useState('')
  function position(values){
    change({layout:design.layout.map((point,i)=>i===active?point.map((v,j)=>values[j]??v):point)})
  }
  async function importCard(e){
    const image=e.target.files[0]
    if(!image)return
    e.target.value=''
    if(image.size>6000000||!['image/png','image/jpeg','image/webp'].includes(image.type))return notify('Use a landscape PNG, JPG or WebP under 6 MB.')
    busy(true)
    try{
      const bitmap=await createImageBitmap(image)
      const canvas=document.createElement('canvas')
      canvas.width=1080
      canvas.height=684
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#fff'
      ctx.fillRect(0,0,1080,684)
      const scale=Math.min(1080/bitmap.width,684/bitmap.height)
      const w=bitmap.width*scale,h=bitmap.height*scale
      ctx.drawImage(bitmap,(1080-w)/2,(684-h)/2,w,h)
      bitmap.close()
      const pixels=ctx.getImageData(300,200,660,410).data
      let light=0
      for(let i=0;i<pixels.length;i+=40)light+=pixels[i]*.3+pixels[i+1]*.59+pixels[i+2]*.11
      let art
      for(const quality of [.9,.75,.55,.35]){
        art=canvas.toDataURL('image/webp',quality)
        if(art.startsWith('data:image/png'))art=canvas.toDataURL('image/jpeg',quality)
        if(art.length<120000)break
      }
      if(art.length>=120000)throw new Error()
      change({art,color:light*40/pixels.length>145?'#121624':'#ffffff',layout:[[30,52,24],[160,115,23],[160,157,18],[160,199,18],[160,241,18],[160,283,18]]})
    }catch{notify('Choose a smaller, clear card image.')}finally{busy(false)}
  }
  function change(fields){
    setDesign(d=>({...d,...fields}))
    notify('')
  }
  async function save(){
    if(!design.brand.trim() || !design.plan.trim())return notify('Enter a name and card title.')
    busy(true)
    try{
      const {brand,plan,pattern,color,logo,askSeat,askGuardian,art,layout}=design
      await saveOrganisation({brand,plan,pattern,color,logo,askSeat,askGuardian,art,layout})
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
        <div style={{width:'100%',cursor:design.art?'crosshair':'default'}} onClick={e=>{
          if(!design.art)return
          const r=svg.current.getBoundingClientRect()
          position([Math.min(510,Math.max(0,Math.round((e.clientX-r.left)*540/r.width))),Math.min(338,Math.max(20,Math.round((e.clientY-r.top)*342/r.height)))])
        }}><Pass data={{...design,name:sampleName.trim()||design.name,brand:design.brand || 'Organisation'}} svgRef={svg}/></div>
        <p>Preview · Member details come from the admission form</p>
      </div>
      <div className="cm-fields">
        <label>Organisation name<input maxLength="40" value={design.brand} onChange={e=>change({brand:e.target.value})}/></label>
        <label>Upload your blank card template
          <input type="file" disabled={working} accept="image/jpeg,image/png,image/webp" onChange={importCard}/>
        </label>
        <p>Landscape image with your logo and labels. Remove personal details first. This artwork appears on every new card.</p>
        {design.art?<fieldset className="template-tools">
          <legend>Place member details</legend>
          <label>Preview name only<input placeholder="Try a member name" maxLength={100} value={sampleName} onChange={e=>setSampleName(e.target.value)}/></label>
          <p>Tap the card to position the selected field. Each approved card uses the member’s own details.</p>
          <label>Choose a field, then tap its position on the preview
            <select value={active} onChange={e=>select(Number(e.target.value))}>{['Organisation','Name','Member ID','Plan','Joining date','Valid until'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select>
          </label>
          {['Horizontal','Vertical','Text size (0 hides field)'].map((label,i)=><label key={label}>{label} · {design.layout[active][i]}
            <input type="range" min={i===1?16:0} max={[510,338,36][i]} value={design.layout[active][i]} onChange={e=>position({[i]:Number(e.target.value)})}/>
          </label>)}
          <label>Text colour<input type="color" value={design.color} onChange={e=>change({color:e.target.value})}/></label>
          <button className="cm-btn" onClick={()=>change({art:undefined,layout:undefined,color:'#3159ee'})}>Use built-in design</button>
        </fieldset>:<><label>Card title<input maxLength="22" value={design.plan} onChange={e=>change({plan:e.target.value})}/></label>
        <div className="cm-row">
          <label>Pattern<select value={design.pattern} onChange={e=>change({pattern:e.target.value})}>{['Orbit','Wave','Ribbon'].map(v=><option key={v}>{v}</option>)}</select></label>
          <label>Colour<input type="color" value={design.color} onChange={e=>change({color:e.target.value})}/></label>
        </div>
        </>}<div className="cm-row">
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

