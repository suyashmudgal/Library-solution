
/**
 * Generates a unique Member ID in format: SR-YYYY-XXXXX
 * @returns {string} e.g. SR-2026-00124
 */
export function generateMemberId() {
  const year = new Date().getFullYear();
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `SR-${year}-${randomNum}`;
}

/**
 * Generates and downloads a real PDF of the membership card
 * Using jsPDF with an in-memory high-res render of the DOM element
 * Output: CardMaker-Membership-[MEMBER_ID].pdf
 * 
 * @param {HTMLElement} element - The DOM element containing the card
 * @param {string} memberId - Real member ID
 * @returns {Promise<boolean>}
 */
export async function downloadCardAsPdf(element, memberId = 'MEMBER') {
  if (!element) {
    throw new Error('Card element not found');
  }

  try {
    // Render only the self-contained SVG, independent of page fonts and viewport size.
    const svg = element.querySelector('svg').cloneNode(true);
    svg.removeAttribute('style');
    const canvas = document.createElement('canvas');
    canvas.width = svg.viewBox.baseVal.width * 3;
    canvas.height = svg.viewBox.baseVal.height * 3;
    svg.setAttribute('width', canvas.width);
    svg.setAttribute('height', canvas.height);
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0);
    const dataUrl = canvas.toDataURL('image/png');
    // A full sheet prevents "fit to paper" from enlarging a wallet-size PDF.
    const width = 85.6, height = 53.98;
    const {jsPDF}=await import('jspdf');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    pdf.viewerPreferences({PrintScaling:'None'});
    const x = (pdf.internal.pageSize.getWidth() - width) / 2, y = 24;
    pdf.addImage(dataUrl, 'PNG', x, y, width, height, undefined, 'FAST');
    pdf.setDrawColor(110);
    pdf.setLineWidth(0.15);
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      const cx=x+(dx>0?width:0), cy=y+(dy>0?height:0);
      pdf.line(cx+dx,cy,cx+4*dx,cy);
      pdf.line(cx,cy+dy,cx,cy+4*dy);
    }

    // 6. Format exact expected filename: CardMaker-Membership-[MEMBER_ID].pdf
    const cleanId = String(memberId || 'MEMBER').replace(/[^a-zA-Z0-9-_]/g, '');
    const fileName = `CardMaker-Membership-${cleanId}.pdf`;

    // 7. Explicit PDF Blob download mechanism to guarantee correct extension and no UUID names
    const pdfBlob = pdf.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.style.display = 'none';
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();

    // 8. Clean up temporary object URL and element
    setTimeout(() => {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      URL.revokeObjectURL(blobUrl);
    }, 1500);

    return true;
  } catch (error) {
    console.error('Failed to generate PDF:', error);
    throw error;
  }
}

/**
 * Format fee as Indian Rupee (₹)
 * @param {number|string} amount
 * @returns {string}
 */
export function formatCurrency(amount) {
  if (!amount && amount !== 0) return '₹0';
  const num = Number(amount);
  return `₹${num.toLocaleString('en-IN')}`;
}
