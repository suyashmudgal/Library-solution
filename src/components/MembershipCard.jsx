import {forwardRef} from 'react'
import {Pass} from './landing/Pass'
import {issuedDesign} from './landing/design'

export default forwardRef(function MembershipCard({member,className=''},ref) {
  if (member?.status !== 'APPROVED') return null
  return <div className={'issued-card '+className} id="printable-card" ref={ref}>
    <Pass member={member} data={issuedDesign(member)}/>
  </div>
})
