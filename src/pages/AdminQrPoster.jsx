import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { toPng } from 'html-to-image';
import Button from '../components/Button';
import {Printer, Download, Copy, Check} from 'lucide-react';
import {selectedDesign} from '../components/landing/design';
import {useAccount,saveOrganisation} from '../services/workspace'

export default function AdminQrPoster() {
  const owner=useAccount()
  const publicSite=location.protocol==='https:' && location.hostname.includes('.') &&
    !/^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)|\.(local|localhost|internal)$/i.test(location.hostname)
  const QR_TARGET_URL=publicSite ? location.origin+'/join/'+owner.id : ''
  const [error,setError]=useState('')
  const {brand,Icon,logo}=selectedDesign();
  const [name,rename]=useState(brand)
  const [saving,setSaving]=useState(false)
  const [notice,report]=useState('')
  const dirty=name.trim()!==brand
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const posterRef = useRef(null);

  useEffect(() => {
    if(!QR_TARGET_URL)return
    let active=true
    async function generateQr() {
      try {
        const response=await fetch('/api/join?org='+owner.id,{credentials:'omit',cache:'no-store'})
        if(!response.ok || (await response.json()).brand!==brand)throw new Error('Admission form unavailable')
        const url = await QRCode.toDataURL(QR_TARGET_URL, {
          width: 800,
          margin: 4,
          errorCorrectionLevel: 'H', // High error tolerance (30%), optimal for printed paper
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
        if(active)setQrDataUrl(url);
      } catch (err) {
        if(active)setError(err.message);
      }
    }
    generateQr();
    return ()=>{active=false}
  }, [QR_TARGET_URL,owner.id,brand]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(QR_TARGET_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadPng = async () => {
    if (!posterRef.current) return;
    setIsDownloadingPng(true);
    try {
      const dataUrl = await toPng(posterRef.current, {
        pixelRatio: 2, skipFonts: true,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.download = 'CardMaker-Registration-QR-Standee.png';
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to download PNG:', err);
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!posterRef.current) return;
    setIsDownloadingPdf(true);
    try {
      const dataUrl = await toPng(posterRef.current, {
        pixelRatio: 2, skipFonts: true,
        backgroundColor: '#ffffff',
      });

      // Standard A4 portrait: 210mm x 297mm
      const {jsPDF}=await import('jspdf');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      // Measure poster aspect ratio
      const elWidth = posterRef.current.offsetWidth || 600;
      const elHeight = posterRef.current.offsetHeight || 800;
      const aspect = elHeight / elWidth;

      // Fit nicely onto A4 with margins
      const renderWidth = Math.min(180, 270 / aspect);
      const renderHeight = renderWidth * aspect;
      const xOffset = (pageWidth - renderWidth) / 2;
      const yOffset = (pageHeight - renderHeight) / 2;

      pdf.addImage(dataUrl, 'PNG', xOffset, yOffset, renderWidth, renderHeight);
      pdf.save('CardMaker-Registration-QR-Standee.pdf');
    } catch (err) {
      console.error('Failed to download PDF:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if(!publicSite || error)return <section className="portal-narrow">
    <small>{brand} · Admission QR</small>
    <h1>{error?'Check the admission link':'Open the published site to print a QR'}</h1>
    <p>{error?'The public form could not be verified. Reload this page before printing.':'This address works only on your computer. Open CardMaker on its public HTTPS domain so customers can scan the poster using mobile data or Wi-Fi.'}</p>
    <Link className="portal-link" to={'/join/'+owner.id}>Preview admission form</Link>
    <Link className="portal-link" to="/admin">Back to applications</Link>
  </section>
  return <section className="cm-wrap poster-layout">
    <div className="no-print">
      <small>Admin workspace</small>
      <h1>Admission QR</h1>
      <form className="cm-fields" onSubmit={async e=>{
        e.preventDefault()
        if(!name.trim()||saving)return
        setSaving(true)
        try{
          await saveOrganisation({...owner.design,brand:name.trim()})
          report('Updated on the poster, form and future cards.')
        }catch{report('Could not save. Please retry.')}
        finally{setSaving(false)}
      }}>
        <label>Library or business name<input maxLength={40} required value={name} onChange={e=>{rename(e.target.value);report('')}}/></label>
        {dirty&&<button className="cm-btn primary" disabled={saving||!name.trim()}>{saving?'Saving…':'Save organisation name'}</button>}
        {notice&&<p role="status">{notice}</p>}
      </form>
      <p>Scan to apply to {brand}. New requests appear only in your dashboard.</p>
      <div className="qr-link"><a href={QR_TARGET_URL}>{QR_TARGET_URL}</a>
        <button onClick={handleCopyLink} aria-label="Copy admission link">{copied?<Check/>:<Copy/>}</button>
      </div>
      {!dirty&&<div className="cm-actions">
        <Button icon={Printer} disabled={!qrDataUrl} onClick={handlePrint}>Print</Button>
        <Button variant="outline" icon={Download} disabled={!qrDataUrl} isLoading={isDownloadingPdf} onClick={handleDownloadPdf}>PDF</Button>
        <Button variant="outline" icon={Download} disabled={!qrDataUrl} isLoading={isDownloadingPng} onClick={handleDownloadPng}>PNG</Button>
      </div>}
      <Link className="portal-link" to="/admin">Back to applications</Link>
    </div>
    <div ref={posterRef} id="printable-qr-poster" className="admit-poster">
      {logo?<img src={logo} width="60" alt=""/>:<Icon size={48}/>}
      <strong>{brand}</strong>
      <h2>Scan to apply</h2>
      {qrDataUrl?<img src={qrDataUrl} alt="Scan to open admission form" width="280"/>:<p>Preparing QR…</p>}
      <p>Fill in your details. Keep the application page open to download your card after approval.</p>
      <b>CardMaker</b>
    </div>
  </section>
}
