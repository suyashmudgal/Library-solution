import {useId} from 'react'
import {formatDate,isMembershipExpired} from '../../utils/dateUtils'

export function Pass({data,member,svgRef}) {
  const {brand,plan,color,pattern,Icon,logo}=data
  const id=useId().replaceAll(':','')
  const [r,g,b]=color.slice(1).match(/../g).map(v=>parseInt(v,16))
  const ink=r*.299+g*.587+b*.114>150?'#10152c':'#fff'
  const expired=member && (isMembershipExpired(member.validTill)||member.cardStatus==='EXPIRED')
  const name=member?.name || data.name
  const fields=[
    ['MEMBER ID',member?.memberId || data.number],
    ['SUBSCRIPTION',member ? member.membershipPlan || '—' : '3 months'],
    ['JOINING DATE',member ? formatDate(member.joiningDate,'short') : '01 Jan 2026'],
    ['VALID UNTIL',member ? formatDate(member.validTill,'short') : '31 Mar 2026']
  ]
  if(data.art)return <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 342" width="540" height="342" role="img" aria-label={brand+' membership card'} style={{width:'100%',height:'auto',display:'block'}} fontFamily="Arial, sans-serif">
    <image href={data.art} width="540" height="342"/>
    {[brand,name,...fields.map(f=>f[1])].map((value,i)=>{
      const [x,y,size]=data.layout[i]
      return size>0&&<text key={i} x={x} y={y} fill={color} fontWeight="bold" fontSize={Math.min(size,(535-x)/(Math.max(1,value.length)*.68))}>{value}</text>
    })}
  </svg>
  return <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 342" width="540" height="342" role="img"
    aria-label={brand+' '+(member?'':'sample ')+'membership card'} style={{width:'100%',height:'auto',display:'block'}} fontFamily="Arial, sans-serif">
    <defs>
      <clipPath id={id}><rect width="540" height="342" rx="23"/></clipPath>
      <linearGradient id={id+'shine'} x2="1" y2=".4"><stop stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#fff" stopOpacity=".16"/></linearGradient>
    </defs>
    <g clipPath={'url(#'+id+')'}>
      <rect width="540" height="342" fill={color}/>
      <rect width="540" height="342" fill={'url(#'+id+'shine)'}/>
      <g stroke={ink} strokeWidth=".9" fill="none" opacity=".32">
        {Array.from({length:32},(_,i)=>pattern==='Orbit'
          ? <ellipse key={i} cx="500" cy="55" rx={110+i*2} ry={37+i} transform={'rotate('+i*3+' 500 55)'}/>
          : <path key={i} d={pattern==='Wave'?'M200 '+(108+i*3)+' Q380 '+(-60+i*6)+' 560 '+(48-i*3):'M'+(310+i*4)+' 160 Q480 120 510 '+(-60+i*3)}/>)}
      </g>
      <rect x="26" y="21" width="62" height="62" fill="white" rx="16"/>
      {logo?<image href={logo} x="30" y="25" width="54" height="54"/>:<Icon x="37" y="32" width="40" height="40" stroke="#192342"/>}
      <g fill={ink}><text x="105" y="48" fontSize={Math.min(30,410/Math.max(1,brand.length))} fontWeight="bold">{brand}</text>
        <text x="106" y="73" fontSize="14" letterSpacing="1.7">{plan.toUpperCase()}</text></g>
      <path d="M0 103H540V335H0Z" fill="#fafbff"/>
      <text x="30" y="138" fontSize="14" fill="#56627b" letterSpacing="1.4">MEMBER NAME</text>
      <text x="29" y="174" fontWeight="bold" fill="#101426" fontSize={Math.min(32,570/Math.max(name.length,1))}>{name}</text>
      <rect x="410" y="133" width="102" height="34" rx="17" fill={!member?'#e4eafe':expired?'#ffe1db':'#d1f6ea'}/>
      <text x="461" y="155" textAnchor="middle" fontWeight="bold" fontSize="14" fill={!member?'#2b4dbe':expired?'#992a13':'#046551'}>{!member?'SAMPLE':expired?'EXPIRED':'ACTIVE'}</text>
      <path d="M30 194H510" stroke="#d4d9e7"/>
      {fields.map(([label,value],i)=><g key={label} transform={'translate('+(30+256*(i%2))+' '+(222+64*Math.floor(i/2))+')'}>
        <text fontSize="14" fill="#56627b" letterSpacing="1.2">{label}</text>
        <text y="27" fontSize={Math.min(22,320/String(value).length)} fontWeight="bold" fill="#151c32">{value}</text>
      </g>)}
      <rect x="1" y="1" width="538" height="340" fill="none" stroke="#ffffff" strokeOpacity=".3" strokeWidth="2" rx="23"/>
    </g>
  </svg>
}
