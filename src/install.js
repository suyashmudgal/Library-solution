let pending
window.addEventListener('beforeinstallprompt', event=>{
  event.preventDefault()
  pending=event
})
window.addEventListener('appinstalled',()=>{pending=null})

export async function promptInstall(){
  if(!pending)return false
  const event=pending
  pending=null
  await event.prompt()
  return (await event.userChoice).outcome==='accepted'
}
