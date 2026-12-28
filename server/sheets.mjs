// Only accept deployed Apps Script endpoints. Never forward POST data on a redirect.
export const validHook=url=>typeof url==='string'&&/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/.test(url)

export async function sendSheet(link,memberId,form){
  if(!validHook(link.sheet_hook))return false
  const signal=AbortSignal.timeout(10000)
  const row=form?[memberId,form.name,form.mobile,form.fatherName,form.seatNumber,
    form.membershipPlan,form.feePaid,form.paymentDate,form.joiningDate,form.validTill]:null
  try{
    let res=await fetch(link.sheet_hook,{
      method:'POST',redirect:'manual',signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({key:link.sheet_key,owner:link.id,sheet:link.sheet_id,row})
    })
    if([302,303].includes(res.status)){
      const target=new URL(res.headers.get('location'))
      if(target.origin!=='https://script.googleusercontent.com')return false
      res=await fetch(target,{signal,redirect:'error'})
    }
    if(!res.ok)return false
    const data=await res.json()
    return data.ok===true&&data.sheet===link.sheet_id&&data.owner===link.id
  }catch{return false}
}

export async function deliver(sql,owner,id){
  const record=await sql(`SELECT a.id,a.sheet_hook,a.sheet_id,a.sheet_key,r.form
    FROM accounts a JOIN requests r ON a.id=r.account AND a.sheet_id=r.sheet_pending
    WHERE a.id=? AND r.id=? AND a.enabled=1`).get(owner,id)
  if(!record || !await sendSheet(record,id,JSON.parse(record.form)))return false
  await sql('UPDATE requests SET sheet_pending=NULL WHERE id=? AND account=? AND sheet_pending=?').run(id,owner,record.sheet_id)
  return true
}
