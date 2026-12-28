import {calculateValidTill, getTodayDateString, determineCardStatus} from '../utils/dateUtils'

export const isDemo = /^\/demo(?:\/|$)/.test(window.location.pathname)
export const demoUser = 'owner.demo'
export const demoPassword = 'RangZip@Demo26'
const session = 'cm_demo_login_v1'
const records = 'cm_demo_applications_v1'
const event = 'cm-demo-change'

export function loginAdmin(username,password){
  if(username.trim().toLowerCase() !== demoUser || password !== demoPassword) return false
  sessionStorage.setItem(session,'yes')
  return true
}
export const logoutAdmin = () => sessionStorage.removeItem(session)
export const isAdminAuthenticated = () => sessionStorage.getItem(session)==='yes'

function sample(){
  const today=getTodayDateString()
  return ['Aarav Sharma','Nisha Patel','Rohan Verma','Aditi Rao'].map((name,i)=>{
    const status=i<2?'PENDING':'APPROVED'
    const joiningDate=i===3?'2020-01-01':today
    const membershipPlan=i%2?'1 Month':'3 Months'
    return {name,memberId:'MEM9000'+(i+1),seatNumber:['A-12','B-07','A-03','C-05'][i],
      mobile:'000000000'+i,fatherName:'Sample Parent',membershipPlan,joiningDate,
      feePaid:i%2?800:2100,paymentDate:joiningDate,validTill:calculateValidTill(joiningDate,membershipPlan),status}
  })
}
function read(){
  if(!localStorage.getItem(records)) localStorage.setItem(records,JSON.stringify(sample()))
  return JSON.parse(localStorage.getItem(records)).map(row=>({...row,
    cardStatus:determineCardStatus(row.status,row.validTill,row.status==='APPROVED'?'READY':'NOT_READY')}))
}
function save(rows){
  localStorage.setItem(records,JSON.stringify(rows))
  window.dispatchEvent(new Event(event))
}
export function subscribeToMembershipUpdates(callback){
  const storage=e=>{if(e.key===records)callback()}
  window.addEventListener(event,callback)
  window.addEventListener('storage',storage)
  return ()=>{window.removeEventListener(event,callback);window.removeEventListener('storage',storage)}
}
export const getAllMemberships = async () => read()
export const getMembershipById = async id => read().find(m=>m.memberId===id.toUpperCase())
export const searchMemberships = async query => read().filter(m=>m.mobile===query||m.memberId===query.toUpperCase())
export async function submitMembership(form){
  const row={...form,memberId:'MEM'+Date.now(),status:'PENDING',validTill:calculateValidTill(form.joiningDate,form.membershipPlan)}
  save([row,...read()])
  return row
}
function update(id,fields){
  const rows=read()
  const row=rows.find(m=>m.memberId===id)
  if(!row)throw new Error('Demo request missing')
  Object.assign(row,fields)
  save(rows)
  return getMembershipById(id)
}
export const approveMembership = id => update(id,{status:'APPROVED'})
export const rejectMembership = id => update(id,{status:'REJECTED'})
export const deleteMembership = async id => save(read().filter(m=>m.memberId!==id))
export const setDesign = (id,cardFileUrl) => update(id,{cardFileUrl})
export const resetDemo = () => save(sample())
