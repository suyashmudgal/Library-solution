import {useSyncExternalStore} from 'react'
let account
const listeners=new Set()
function setAccount(value){
  account=value
  listeners.forEach(fn=>fn())
}
function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
export const useAccount=()=>useSyncExternalStore(subscribe,()=>account)
export const currentAccount=()=>account
export const isAdminAuthenticated=()=>account?.role==='owner' && !!account.design

export async function api(path,body){
  const res=await fetch('/api/'+path,{
    method:body?'POST':'GET',cache:'no-store',
    headers:{'Content-Type':'application/json','X-Workspace':account?.id||''},
    body:body?JSON.stringify(body):undefined
  })
  const data=await res.json()
  if(!res.ok){
    if(res.status===401 && path!=='login')setAccount(null)
    throw new Error(data.error)
  }
  return data
}
export async function restoreAccount(){
  const user=await api('session')
  if(user?.id!==account?.id || user?.version!==account?.version || account===undefined)setAccount(user)
}
export async function loginAdmin(username,password){
  const user=await api('login',{username,password})
  setAccount(user)
  localStorage.setItem('cm-session-changed',String(Date.now()))
}
export async function logoutAdmin(){
  await api('logout',{})
  setAccount(null)
  localStorage.setItem('cm-session-changed',String(Date.now()))
}
export async function saveOrganisation(value){
  await api('design',value)
  await restoreAccount()
  localStorage.setItem('cm-session-changed',String(Date.now()))
}
window.addEventListener('storage',e=>{
  if(e.key==='cm-session-changed')window.location.reload()
})
export const getAllMemberships=(since='')=>api('members?since='+encodeURIComponent(since))
export async function getMembershipById(key){
  const path=key.startsWith('MEM')?'member?id=':'receipt?key='
  return api(path+encodeURIComponent(key))
}
export const submitMembership=(form,org)=>api('join?org='+encodeURIComponent(org),form)
export const approveMembership=memberId=>api('approve',{memberId,version:account.version})
export const rejectMembership=memberId=>api('reject',{memberId})
export const deleteMembership=memberId=>api('delete',{memberId})
export function subscribeToMembershipUpdates(callback){
  window.addEventListener('focus',callback)
  return ()=>window.removeEventListener('focus',callback)
}
