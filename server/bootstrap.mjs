import {createApi} from './api.mjs'
const api=createApi()
try{
  const result=await api.provision(process.argv[2] || 'rangzip','platform')
  console.log('Platform account',result.username,'Password',result.password)
}finally{api.close()}
