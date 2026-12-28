import React, { useState,useEffect } from 'react';
import { useNavigate,useParams,Link } from 'react-router-dom';
import MembershipForm from '../components/MembershipForm';
import { submitMembership,api } from '../services/workspace';

export default function Register({ isFromQr = false }) {
  const {org}=useParams()
  const [profile,show]=useState(null)
  useEffect(()=>{
    let active=true
    if(org)api('join?org='+encodeURIComponent(org)).then(data=>{if(active)show({...data,id:org})}).catch(()=>{if(active)show({id:org,failed:true})})
    return ()=>{active=false}
  },[org])
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (formData) => {
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const created = await submitMembership(formData,org);
      navigate(`/application-submitted?memberId=${encodeURIComponent(created.ticket)}`);
    } catch (err) {
      console.error('Registration failed:', err);
      setErrorMessage(err.message || 'Unable to connect to the membership service. Please try again.');
      setIsSubmitting(false);
    }
  };

  if(!org||profile?.id!==org||profile.failed)return <section className="portal-narrow">
    <small>Member admission</small><h1>{!org?'Use your organisation’s QR':profile?.failed?'Admission link unavailable':'Opening admission form…'}</h1>
    <p>Scan the poster at reception or open the link shared by your organisation.</p>
    <Link className="portal-link" to="/status">Check an existing application</Link>
  </section>
  return <section className="portal-narrow admission">
    {profile.logo && <img width="60" alt="" src={profile.logo}/>}
    <small>{isFromQr?'QR admission':'Member admission'} · {profile.brand}</small>
    <h1>Apply for membership</h1>
    <p>Enter your details for review. You’ll be able to download your card here once the admin approves.</p>
    <div className="progress-steps"><b>01 &nbsp; Details</b><span>02 &nbsp; Review</span><span>03 &nbsp; Card</span></div>
    {errorMessage && <p role="alert">{errorMessage}</p>}
    <MembershipForm key={org} profile={profile} onSubmit={handleSubmit} isSubmitting={isSubmitting}/>
  </section>
}
