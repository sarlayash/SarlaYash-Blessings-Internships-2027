import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { ResolvedOffer } from '../types';
import { triggerFileDownload } from './defaults';

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [15, 23, 42];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixWithWhite(rgb: [number, number, number], ratio: number): [number, number, number] {
  // ratio 0.92 => 92% white, 8% accent
  return [
    Math.round(255 * ratio + rgb[0] * (1 - ratio)),
    Math.round(255 * ratio + rgb[1] * (1 - ratio)),
    Math.round(255 * ratio + rgb[2] * (1 - ratio)),
  ];
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'Intern';
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'JPEG';
  }
  if (dataUrl.startsWith('data:image/webp')) {
    return 'WEBP';
  }
  return 'PNG';
}

function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/₹\s?/g, 'Rs. ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2026/g, '...');
}

export function buildOfferPdfDoc(offer: ResolvedOffer): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2; // 170mm
  const bottomLimit = pageHeight - 24;

  const accent = hexToRgb(offer.accentColor || '#0F172A');
  const tintBg = mixWithWhite(accent, 0.94);
  const borderLight: [number, number, number] = [226, 232, 240];
  const inkPrimary: [number, number, number] = [15, 23, 42];
  const inkSecondary: [number, number, number] = [71, 85, 105];
  const inkMuted: [number, number, number] = [100, 116, 139];

  const isEditorial = offer.letterStyle === 'editorial';
  const isModern = offer.letterStyle === 'modern';
  const bodyFont = isEditorial ? 'times' : 'helvetica';
  const headingFont = isEditorial ? 'times' : 'helvetica';

  let pageNumber = 1;
  let y = 18;

  const drawFooter = (currentPage: number) => {
    const footerY = pageHeight - 13;
    pdf.setDrawColor(...borderLight);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, footerY - 4, pageWidth - marginX, footerY - 4);

    pdf.setFont(bodyFont, 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...inkMuted);

    const footerLeftParts = [offer.companyName, offer.companyWebsite, offer.companyEmail].filter(Boolean);
    pdf.text(sanitizePdfText(footerLeftParts.join('  ·  ')), marginX, footerY);
    pdf.text(sanitizePdfText(`Ref: ${offer.offerRef}   ·   Page ${currentPage}`), pageWidth - marginX, footerY, {
      align: 'right',
    });
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      drawFooter(pageNumber);
      pdf.addPage();
      pageNumber += 1;
      y = 22;
      // Subtle continuation top rule
      pdf.setDrawColor(...borderLight);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, 14, pageWidth - marginX, 14);
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(...inkMuted);
      pdf.text(sanitizePdfText(`${offer.companyName} - Offer Letter (${offer.name})`), marginX, 11.5);
      pdf.text(sanitizePdfText(offer.offerRef), pageWidth - marginX, 11.5, { align: 'right' });
    }
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxWidth: number,
    fontSize: number,
    lineHeightMm: number,
    style: 'normal' | 'bold' | 'italic' = 'normal',
    color: [number, number, number] = inkPrimary,
    font: string = bodyFont
  ) => {
    pdf.setFont(font, style);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...color);
    const lines = pdf.splitTextToSize(sanitizePdfText(text), maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeightMm);
      pdf.text(line, x, y);
      y += lineHeightMm;
    }
  };

  // --- HEADER / LETTERHEAD ---
  if (isEditorial) {
    // Classical centered serif masthead with double hairline rule
    pdf.setFillColor(...accent);
    pdf.rect(0, 0, pageWidth, 2.2, 'F');

    y = 18;
    if (offer.logoDataUrl) {
      try {
        pdf.addImage(
          offer.logoDataUrl,
          detectImageFormat(offer.logoDataUrl),
          pageWidth / 2 - 7,
          y - 2,
          14,
          14,
          undefined,
          'FAST'
        );
        y += 15;
      } catch {
        // Skip invalid logo cleanly
      }
    }

    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(19);
    pdf.setTextColor(...accent);
    pdf.text(offer.companyName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
    y += 5.5;

    if (offer.companyTagline) {
      pdf.setFont(headingFont, 'italic');
      pdf.setFontSize(9.5);
      pdf.setTextColor(...inkSecondary);
      pdf.text(offer.companyTagline, pageWidth / 2, y, { align: 'center' });
      y += 4.5;
    }

    const contactLine = [offer.companyAddress, offer.companyPhone, offer.companyEmail]
      .filter(Boolean)
      .join('  ·  ');
    if (contactLine) {
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...inkMuted);
      pdf.text(contactLine, pageWidth / 2, y, { align: 'center' });
      y += 5;
    }

    pdf.setDrawColor(...accent);
    pdf.setLineWidth(0.6);
    pdf.line(marginX, y, pageWidth - marginX, y);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, y + 1.2, pageWidth - marginX, y + 1.2);
    y += 9;
  } else if (isModern) {
    // Minimal clean left-aligned letterhead with crisp accent rule on top
    pdf.setFillColor(...accent);
    pdf.rect(marginX, 16, 18, 1.4, 'F');
    y = 24;

    let textStartX = marginX;
    if (offer.logoDataUrl) {
      try {
        pdf.addImage(
          offer.logoDataUrl,
          detectImageFormat(offer.logoDataUrl),
          marginX,
          y - 5,
          12,
          12,
          undefined,
          'FAST'
        );
        textStartX = marginX + 16;
      } catch {
        // Skip invalid logo cleanly
      }
    }

    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(17);
    pdf.setTextColor(...inkPrimary);
    pdf.text(offer.companyName, textStartX, y + 1);

    if (offer.companyTagline) {
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...inkSecondary);
      pdf.text(offer.companyTagline, textStartX, y + 6);
    }

    // Right-aligned contact metadata
    pdf.setFont(bodyFont, 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...inkMuted);
    const rightLines = [
      offer.companyAddress,
      [offer.companyEmail, offer.companyPhone].filter(Boolean).join(' · '),
      offer.companyWebsite,
    ].filter(Boolean);
    rightLines.forEach((line, idx) => {
      pdf.text(line, pageWidth - marginX, y - 1 + idx * 3.8, { align: 'right' });
    });

    y = 39;
    pdf.setDrawColor(...borderLight);
    pdf.setLineWidth(0.35);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 8;
  } else {
    // Executive Classic (Default)
    pdf.setFillColor(...accent);
    pdf.rect(0, 0, pageWidth, 4.5, 'F');

    y = 19;
    let textStartX = marginX;
    if (offer.logoDataUrl) {
      try {
        pdf.addImage(
          offer.logoDataUrl,
          detectImageFormat(offer.logoDataUrl),
          marginX,
          y - 3,
          13,
          13,
          undefined,
          'FAST'
        );
        textStartX = marginX + 17;
      } catch {
        // Skip invalid logo cleanly
      }
    }

    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(16.5);
    pdf.setTextColor(...accent);
    pdf.text(offer.companyName, textStartX, y + 2);

    if (offer.companyTagline) {
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...inkSecondary);
      pdf.text(offer.companyTagline, textStartX, y + 7);
    }

    // Right-aligned office details
    pdf.setFont(bodyFont, 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(...inkMuted);
    const officeLines = [
      offer.companyAddress,
      [offer.companyEmail, offer.companyPhone].filter(Boolean).join('  ·  '),
      offer.companyWebsite,
    ].filter(Boolean);
    officeLines.forEach((line, idx) => {
      pdf.text(line, pageWidth - marginX, y - 0.5 + idx * 3.8, { align: 'right' });
    });

    y = 36;
    pdf.setDrawColor(...accent);
    pdf.setLineWidth(0.5);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 8;
  }

  // --- META ROW: DATE / REF / RECIPIENT ---
  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...inkMuted);
  pdf.text(`Date: ${offer.issueDateFormatted}`, marginX, y);
  pdf.text(`Reference: ${offer.offerRef}`, pageWidth - marginX, y, { align: 'right' });
  y += 8;

  pdf.setFont(bodyFont, 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(...inkPrimary);
  pdf.text(offer.name, marginX, y);
  y += 4.6;

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(9.2);
  pdf.setTextColor(...inkSecondary);
  pdf.text(offer.email, marginX, y);
  y += 9;

  // --- SUBJECT LINE ---
  if (isEditorial) {
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(...accent);
    pdf.text(sanitizePdfText(offer.subjectLine), marginX, y);
    y += 2;
    pdf.setDrawColor(...borderLight);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 7;
  } else {
    pdf.setFillColor(...tintBg);
    pdf.rect(marginX, y - 4.5, contentWidth, 9.2, 'F');
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...accent);
    pdf.text(sanitizePdfText(offer.subjectLine), marginX + 4, y + 1.2);
    y += 11;
  }

  // --- GREETING & OPENING ---
  writeWrapped(offer.greeting, marginX, contentWidth, 10, 5.2, 'normal', inkPrimary);
  y += 3;

  writeWrapped(offer.openingParagraph, marginX, contentWidth, 9.7, 5.2, 'normal', inkPrimary);
  y += 3.5;

  // --- KEY INTERNSHIP TERMS TABLE (supports multi-line values cleanly) ---
  const rawSummaryRows: Array<[string, string]> = [
    ['Program / Role', offer.role],
    ['Focus Area', offer.department],
    ['Start Date', offer.startDateFormatted],
    ['Duration', offer.duration],
    ['Work Mode', offer.workMode],
    ['Daily Commitment', offer.workingHours],
    ['Merit Stipend', offer.stipend],
    ['Lead / Contact', offer.reportingTo],
  ];
  const summaryRows = rawSummaryRows.filter(([, val]) => Boolean(val && val.trim()));

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(8.6);
  const measuredRows = summaryRows.map(([label, value]) => {
    const wrappedLines = pdf.splitTextToSize(sanitizePdfText(value), contentWidth - 46) as string[];
    const lines = wrappedLines.length > 0 ? wrappedLines : [''];
    const height = Math.max(6.6, lines.length * 4.2 + 2.6);
    return { label, lines, height };
  });

  const tableHeight = measuredRows.reduce((sum, r) => sum + r.height, 0);
  ensureSpace(tableHeight + 10);

  pdf.setDrawColor(...borderLight);
  pdf.setLineWidth(0.3);
  if (!isEditorial) {
    pdf.rect(marginX, y, contentWidth, tableHeight);
  } else {
    pdf.line(marginX, y, pageWidth - marginX, y);
  }

  let rowY = y;
  measuredRows.forEach((row, idx) => {
    if (idx % 2 === 0 && !isEditorial) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(marginX + 0.2, rowY + 0.2, contentWidth - 0.4, row.height - 0.3, 'F');
    }
    if (idx > 0) {
      pdf.setDrawColor(...borderLight);
      pdf.setLineWidth(0.2);
      pdf.line(marginX, rowY, pageWidth - marginX, rowY);
    }

    pdf.setFont(bodyFont, 'bold');
    pdf.setFontSize(8.3);
    pdf.setTextColor(...inkSecondary);
    pdf.text(row.label, marginX + 3.5, rowY + 4.4);

    pdf.setFont(bodyFont, 'normal');
    pdf.setFontSize(8.6);
    pdf.setTextColor(...inkPrimary);
    row.lines.forEach((line, lineIdx) => {
      pdf.text(line, marginX + 42, rowY + 4.4 + lineIdx * 4.2);
    });

    rowY += row.height;
  });

  if (isEditorial) {
    pdf.setDrawColor(...borderLight);
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y + tableHeight, pageWidth - marginX, y + tableHeight);
  }

  y += tableHeight + 7;

  // --- RESPONSIBILITIES ---
  if (offer.responsibilitiesParagraph.trim()) {
    writeWrapped(offer.responsibilitiesParagraph, marginX, contentWidth, 9.7, 5.2, 'normal', inkPrimary);
    y += 3.5;
  }

  // --- TERMS & CONDITIONS BULLETS ---
  if (offer.termsBullets.length > 0) {
    ensureSpace(14);
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...accent);
    pdf.text('Terms & Conditions', marginX, y);
    y += 5;

    for (const bullet of offer.termsBullets) {
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(9.2);
      pdf.setTextColor(...inkPrimary);
      const lines = pdf.splitTextToSize(sanitizePdfText(bullet), contentWidth - 6) as string[];
      ensureSpace(lines.length * 4.7 + 1.5);
      pdf.setFillColor(...accent);
      pdf.circle(marginX + 1.6, y - 1.1, 0.75, 'F');
      lines.forEach((line) => {
        pdf.text(line, marginX + 5.2, y);
        y += 4.7;
      });
      y += 1.2;
    }
    y += 2;
  }

  // --- OPTIONAL PER-INTERN NOTE ---
  if (offer.customNote.trim()) {
    ensureSpace(14);
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...accent);
    pdf.text('Additional Note', marginX, y);
    y += 4.6;
    writeWrapped(offer.customNote, marginX, contentWidth, 9.3, 4.9, 'italic', inkSecondary);
    y += 3;
  }

  // --- CLOSING ---
  writeWrapped(offer.closingParagraph, marginX, contentWidth, 9.7, 5.2, 'normal', inkPrimary);
  y += 9;

  // --- SIGNATURE BLOCK ---
  ensureSpace(34);
  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...inkPrimary);
  pdf.text('Sincerely,', marginX, y);
  y += 12;

  // Left: Authorized Signatory
  pdf.setDrawColor(...inkMuted);
  pdf.setLineWidth(0.35);
  pdf.line(marginX, y, marginX + 62, y);

  // Right: Intern Acceptance
  pdf.line(pageWidth - marginX - 66, y, pageWidth - marginX, y);
  y += 4.6;

  pdf.setFont(headingFont, 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...inkPrimary);
  pdf.text(sanitizePdfText(offer.signatoryName), marginX, y);
  pdf.text(sanitizePdfText(`Accepted by: ${offer.name}`), pageWidth - marginX - 66, y);
  y += 4.3;

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...inkSecondary);
  pdf.text(sanitizePdfText(offer.signatoryTitle), marginX, y);
  pdf.text('Signature & Date', pageWidth - marginX - 66, y);
  y += 4;

  pdf.setTextColor(...inkMuted);
  pdf.text(sanitizePdfText(offer.companyName), marginX, y);

  // Draw footer on final page
  drawFooter(pageNumber);

  return pdf;
}

export function downloadOfferPdf(offer: ResolvedOffer): string {
  const pdf = buildOfferPdfDoc(offer);
  const filename = `Offer_Letter_${sanitizeFilename(offer.name)}_${sanitizeFilename(offer.offerRef)}.pdf`;
  pdf.save(filename);
  return filename;
}

export async function downloadBulkOfferZip(
  offers: ResolvedOffer[],
  companyName: string
): Promise<string> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const offer of offers) {
    const pdf = buildOfferPdfDoc(offer);
    const arrayBuffer = pdf.output('arraybuffer');
    let baseName = `Offer_Letter_${sanitizeFilename(offer.name)}_${sanitizeFilename(offer.offerRef)}`;
    const count = usedNames.get(baseName) || 0;
    usedNames.set(baseName, count + 1);
    if (count > 0) {
      baseName = `${baseName}_${count + 1}`;
    }
    zip.file(`${baseName}.pdf`, arrayBuffer);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const zipName = `${sanitizeFilename(companyName || 'Internship')}_Offer_Letters_${offers.length}.zip`;
  triggerFileDownload(blob, zipName);
  return zipName;
}
