import writeExcelFile from 'write-excel-file/browser'

export async function downloadSheet(members,brand){
  const fields=[
    ['Member ID','memberId',19],['Name','name',28],['Mobile','mobile',17],
    ['Guardian','fatherName',26],['Seat','seatNumber',12],['Plan','membershipPlan',18],
    ['Fee (INR)','feePaid',16],['Payment date','paymentDate',18],
    ['Joined','joiningDate',16],['Valid until','validTill',16],
    ['Decision','status',16],['Card status','cardStatus',18]
  ].filter(([,key])=>!['fatherName','seatNumber'].includes(key)||members.some(m=>m[key]))
  const header=fields.map(([value])=>({value,fontWeight:'bold',color:'#ffffff',backgroundColor:'#5135ab'}))
  const rows=members.map((member,i)=>fields.map(([,key])=>({
    ...(key==='feePaid'?{value:Number(member[key]),type:Number,format:'#,##0.00'}:
      {value:String(member[key]??''),type:String}),
    backgroundColor:i%2?'#f3f2fb':'#ffffff'
  })))
  const name=brand.replace(/[^\p{L}\p{N}\p{M} -]/gu,'').trim()||'Membit'
  await writeExcelFile([header,...rows],{
    sheet:'Memberships',stickyRowsCount:1,columns:fields.map(([, ,width])=>({width}))
  }).toFile(name+'-members-'+new Date().toISOString().slice(0,10)+'.xlsx')
}
