import {IdCard} from 'lucide-react'
import {currentAccount} from '../../services/workspace'

export const blank={Icon:IdCard,name:'Aarav Sharma',number:'CM 08421',brand:'',plan:'Membership card',pattern:'Wave',color:'#3159ee',logo:''}
export function selectedDesign(){
  return {...blank,...currentAccount()?.design}
}
export function issuedDesign(member){
  return {...blank,...member.design}
}
