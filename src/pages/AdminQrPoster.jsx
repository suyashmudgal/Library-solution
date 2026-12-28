import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import jsPDF from 'jspdf';
import { toPng } from 'html-to-image';
import Button from '../components/Button';
import {Printer, Download, Copy, Check} from 'lucide-react';
import {selectedDesign} from '../components/landing/design';
import {useAccount} from '../services/workspace'

export default function AdminQrPoster() {
  const owner=useAccount()
  const QR_TARGET_URL=location.origin+'/join/'+owner.id
  const {brand,Icon,logo}=selectedDesign();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const posterRef = useRef(null);

  useEffect(() => {
    async function generateQr() {
      try {
        const url = await QRCode.toDataURL(QR_TARGET_URL, {
          width: 800,
          margin: 2,
          errorCorrectionLevel: 'H', // High error tolerance (30%), optimal for printed paper
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
        setQrDataUrl(url);
      } catch (err) {
        console.error('Failed to generate QR code:', err);
      }
    }
    generateQr();
  }, [QR_TARGET_URL]);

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

  return <section className="cm-wrap poster-layout">
    <div className="no-print">
      <small>Admin workspace</small>
      <h1>Admission QR</h1>
      <p>Scan to apply to {brand}. New requests appear only in your dashboard.</p>
      <div className="qr-link"><a href={QR_TARGET_URL}>{QR_TARGET_URL}</a>
        <button onClick={handleCopyLink} aria-label="Copy admission link">{copied?<Check/>:<Copy/>}</button>
      </div>
      <div className="cm-actions">
        <Button icon={Printer} disabled={!qrDataUrl} onClick={handlePrint}>Print</Button>
        <Button variant="outline" icon={Download} disabled={!qrDataUrl} isLoading={isDownloadingPdf} onClick={handleDownloadPdf}>PDF</Button>
        <Button variant="outline" icon={Download} disabled={!qrDataUrl} isLoading={isDownloadingPng} onClick={handleDownloadPng}>PNG</Button>
      </div>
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
