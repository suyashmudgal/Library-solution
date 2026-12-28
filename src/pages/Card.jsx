import {useParams} from 'react-router-dom'
import ApplicationSubmitted from './ApplicationSubmitted'

export default function Card(){
  const {memberId}=useParams()
  return <ApplicationSubmitted id={memberId}/>
}
