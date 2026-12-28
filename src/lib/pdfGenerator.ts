import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { ResolvedOffer } from '../types';
import { OFFICIAL_WHATSAPP_GROUP_URL, triggerFileDownload } from './defaults';
import { buildVerificationUrl, createQrMatrix } from './verification';

import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from './brand';
export { APP_LOGO_URL, OFFICIAL_BANNER_URL };
// Native banner dimensions: 1247 x 333 (aspect ratio 3.7447:1)
const BANNER_ASPECT_RATIO = 1247 / 333;

let cachedBannerDataUrl: string | null = null;
let bannerLoadPromise: Promise<string | null> | null = null;

export function loadBannerDataUrl(): Promise<string | null> {
  if (cachedBannerDataUrl) {
    return Promise.resolve(cachedBannerDataUrl);
  }
  if (bannerLoadPromise) {
    return bannerLoadPromise;
  }
  bannerLoadPromise = (async () => {
    try {
      if (typeof fetch === 'undefined') return null;
      const res = await fetch(OFFICIAL_BANNER_URL);
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read banner image'));
        reader.readAsDataURL(blob);
      });
      if (dataUrl.startsWith('data:image/')) {
        cachedBannerDataUrl = dataUrl;
        return dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      bannerLoadPromise = null;
    }
  })();
  return bannerLoadPromise;
}

// Preload banner once in the browser so first PDF click is instant
if (typeof window !== 'undefined') {
  void loadBannerDataUrl();
}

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
  return [
    Math.round(255 * ratio + rgb[0] * (1 - ratio)),
    Math.round(255 * ratio + rgb[1] * (1 - ratio)),
    Math.round(255 * ratio + rgb[2] * (1 - ratio)),
  ];
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9\s_-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'Intern'
  );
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

export function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/₹\s?/g, 'Rs. ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2026/g, '...');
}

export function buildOfferPdfDoc(
  offer: ResolvedOffer,
  bannerDataUrl?: string | null
): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182mm
  const bottomLimit = pageHeight - 13;

  const accent = hexToRgb(offer.accentColor || '#0F172A');
  const tintBg = mixWithWhite(accent, 0.94);
  const borderLight: [number, number, number] = [226, 232, 240];
  const goldLine: [number, number, number] = [202, 160, 64];
  const inkPrimary: [number, number, number] = [15, 23, 42];
  const inkSecondary: [number, number, number] = [71, 85, 105];
  const inkMuted: [number, number, number] = [100, 116, 139];

  const isEditorial = offer.letterStyle === 'editorial';
  const bodyFont = isEditorial ? 'times' : 'helvetica';
  const headingFont = isEditorial ? 'times' : 'helvetica';

  const verification = buildVerificationUrl(offer);
  const qrMatrix = createQrMatrix(verification.url);

  let pageNumber = 1;
  let y = 12;

  const drawFooter = (currentPage: number) => {
    const footerY = pageHeight - 7.5;
    pdf.setDrawColor(...borderLight);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, footerY - 3.6, pageWidth - marginX, footerY - 3.6);

    pdf.setFont(bodyFont, 'normal');
    pdf.setFontSize(7.1);
    pdf.setTextColor(...inkMuted);

    const footerLeftParts = [offer.companyName, offer.companyWebsite, offer.companyEmail].filter(Boolean);
    pdf.text(sanitizePdfText(footerLeftParts.join('  ·  ')), marginX, footerY);
    pdf.text(
      sanitizePdfText(`Ref: ${offer.offerRef}  ·  Verify: ${verification.code}  ·  Page ${currentPage}`),
      pageWidth - marginX,
      footerY,
      { align: 'right' }
    );
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      drawFooter(pageNumber);
      pdf.addPage();
      pageNumber += 1;
      y = 20;
      pdf.setDrawColor(...borderLight);
      pdf.setLineWidth(0.25);
      pdf.line(marginX, 13, pageWidth - marginX, 13);
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(...inkMuted);
      pdf.text(sanitizePdfText(`${offer.companyName} - Offer Letter (${offer.name})`), marginX, 10.5);
      pdf.text(sanitizePdfText(offer.offerRef), pageWidth - marginX, 10.5, { align: 'right' });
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

  // --- FULL-BLEED OFFICIAL BANNER HEADER ---
  const resolvedBanner = bannerDataUrl !== undefined ? bannerDataUrl : cachedBannerDataUrl;
  if (resolvedBanner) {
    const bannerWidth = pageWidth; // 210mm full-bleed
    const bannerHeight = bannerWidth / BANNER_ASPECT_RATIO; // ~56.08mm
    try {
      pdf.addImage(
        resolvedBanner,
        detectImageFormat(resolvedBanner),
        0,
        0,
        bannerWidth,
        bannerHeight,
        undefined,
        'FAST'
      );
      // Thin refined gold accent bar directly beneath banner
      pdf.setFillColor(...goldLine);
      pdf.rect(0, bannerHeight, pageWidth, 0.9, 'F');
      y = bannerHeight + 4.8;
    } catch {
      pdf.setFillColor(...accent);
      pdf.rect(0, 0, pageWidth, 4.5, 'F');
      y = 14;
    }
  } else {
    pdf.setFillColor(...accent);
    pdf.rect(0, 0, pageWidth, 4.5, 'F');
    y = 14;
  }

  // --- COMPACT ORGANIZATION SUB-HEADER ---
  let orgTextX = marginX;
  if (offer.logoDataUrl) {
    try {
      pdf.addImage(
        offer.logoDataUrl,
        detectImageFormat(offer.logoDataUrl),
        marginX,
        y - 2.5,
        10,
        10,
        undefined,
        'FAST'
      );
      orgTextX = marginX + 13;
    } catch {
      // Ignore invalid logo safely
    }
  }

  pdf.setFont(headingFont, 'bold');
  pdf.setFontSize(11.5);
  pdf.setTextColor(...accent);
  pdf.text(sanitizePdfText(offer.companyName), orgTextX, y + 1.5);

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(...inkSecondary);
  if (offer.companyTagline) {
    pdf.text(sanitizePdfText(offer.companyTagline), orgTextX, y + 5.2);
  }

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(...inkMuted);
  pdf.text(sanitizePdfText(`Date: ${offer.issueDateFormatted}`), pageWidth - marginX, y + 1.5, {
    align: 'right',
  });
  pdf.text(sanitizePdfText(`Reference: ${offer.offerRef}`), pageWidth - marginX, y + 5.2, {
    align: 'right',
  });

  y += 6.8;
  pdf.setDrawColor(...borderLight);
  pdf.setLineWidth(0.3);
  pdf.line(marginX, y, pageWidth - marginX, y);
  y += 4.3;

  // --- RECIPIENT ---
  pdf.setFont(bodyFont, 'bold');
  pdf.setFontSize(9.2);
  pdf.setTextColor(...inkPrimary);
  pdf.text(sanitizePdfText(offer.name), marginX, y);
  y += 3.5;

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(8.1);
  pdf.setTextColor(...inkSecondary);
  pdf.text(sanitizePdfText(offer.email), marginX, y);
  y += 5.0;

  // --- SUBJECT LINE ---
  if (isEditorial) {
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(10.0);
    pdf.setTextColor(...accent);
    pdf.text(sanitizePdfText(offer.subjectLine), marginX, y);
    y += 1.5;
    pdf.setDrawColor(...accent);
    pdf.setLineWidth(0.35);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 4.5;
  } else {
    pdf.setFillColor(...tintBg);
    pdf.rect(marginX, y - 3.6, contentWidth, 6.8, 'F');
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(9.2);
    pdf.setTextColor(...accent);
    pdf.text(sanitizePdfText(offer.subjectLine), marginX + 3.5, y + 0.8);
    y += 6.8;
  }

  // --- GREETING & OPENING ---
  writeWrapped(offer.greeting, marginX, contentWidth, 8.5, 3.65, 'normal', inkPrimary);
  y += 1.1;

  writeWrapped(offer.openingParagraph, marginX, contentWidth, 8.1, 3.55, 'normal', inkPrimary);
  y += 1.8;

  // --- KEY INTERNSHIP TERMS TABLE (dynamic multi-line height) ---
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
  pdf.setFontSize(7.7);
  const measuredRows = summaryRows.map(([label, value]) => {
    const wrappedLines = pdf.splitTextToSize(sanitizePdfText(value), contentWidth - 40) as string[];
    const lines = wrappedLines.length > 0 ? wrappedLines : [''];
    const height = Math.max(4.7, lines.length * 3.15 + 1.6);
    return { label, lines, height };
  });

  const tableHeight = measuredRows.reduce((sum, r) => sum + r.height, 0);
  ensureSpace(tableHeight + 6);

  pdf.setDrawColor(...borderLight);
  pdf.setLineWidth(0.25);
  if (!isEditorial) {
    pdf.rect(marginX, y, contentWidth, tableHeight);
  } else {
    pdf.line(marginX, y, pageWidth - marginX, y);
  }

  let rowY = y;
  measuredRows.forEach((row, idx) => {
    if (idx % 2 === 0 && !isEditorial) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(marginX + 0.2, rowY + 0.15, contentWidth - 0.4, row.height - 0.25, 'F');
    }
    if (idx > 0) {
      pdf.setDrawColor(...borderLight);
      pdf.setLineWidth(0.2);
      pdf.line(marginX, rowY, pageWidth - marginX, rowY);
    }

    pdf.setFont(bodyFont, 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...inkSecondary);
    pdf.text(row.label, marginX + 2.8, rowY + 3.25);

    pdf.setFont(bodyFont, 'normal');
    pdf.setFontSize(7.7);
    pdf.setTextColor(...inkPrimary);
    row.lines.forEach((line, lineIdx) => {
      pdf.text(line, marginX + 37, rowY + 3.25 + lineIdx * 3.15);
    });

    rowY += row.height;
  });

  if (isEditorial) {
    pdf.setDrawColor(...borderLight);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, y + tableHeight, pageWidth - marginX, y + tableHeight);
  }

  y += tableHeight + 4.0;

  // --- RESPONSIBILITIES ---
  if (offer.responsibilitiesParagraph.trim()) {
    writeWrapped(offer.responsibilitiesParagraph, marginX, contentWidth, 8.1, 3.55, 'normal', inkPrimary);
    y += 1.8;
  }

  // --- TERMS & CONDITIONS BULLETS ---
  if (offer.termsBullets.length > 0) {
    ensureSpace(10);
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(8.4);
    pdf.setTextColor(...accent);
    pdf.text('Terms & Conditions', marginX, y);
    y += 3.5;

    for (const bullet of offer.termsBullets) {
      pdf.setFont(bodyFont, 'normal');
      pdf.setFontSize(7.75);
      pdf.setTextColor(...inkPrimary);
      const lines = pdf.splitTextToSize(sanitizePdfText(bullet), contentWidth - 5.2) as string[];
      ensureSpace(lines.length * 3.3 + 0.7);
      pdf.setFillColor(...accent);
      pdf.circle(marginX + 1.3, y - 0.85, 0.58, 'F');
      lines.forEach((line) => {
        pdf.text(line, marginX + 4.2, y);
        y += 3.3;
      });
      y += 0.65;
    }
    y += 1.1;
  }

  // --- OPTIONAL PER-INTERN NOTE ---
  if (offer.customNote.trim()) {
    ensureSpace(10);
    pdf.setFont(headingFont, 'bold');
    pdf.setFontSize(8.0);
    pdf.setTextColor(...accent);
    pdf.text('Additional Note', marginX, y);
    y += 3.4;
    writeWrapped(offer.customNote, marginX, contentWidth, 7.9, 3.45, 'italic', inkSecondary);
    y += 1.5;
  }

  // --- CLOSING ---
  writeWrapped(offer.closingParagraph, marginX, contentWidth, 7.9, 3.4, 'normal', inkPrimary);
  y += 2.6;

  // --- OFFICIAL WHATSAPP COHORT GROUP BAR (CLICKABLE LINK) ---
  ensureSpace(9);
  const waBoxH = 7.4;
  pdf.setFillColor(240, 253, 244); // #F0FDF4
  pdf.setDrawColor(187, 247, 208); // #BBF7D0
  pdf.setLineWidth(0.28);
  pdf.roundedRect(marginX, y, contentWidth, waBoxH, 1.2, 1.2, 'FD');

  pdf.setFont(headingFont, 'bold');
  pdf.setFontSize(7.4);
  pdf.setTextColor(20, 83, 45); // #14532D
  pdf.text('Official WhatsApp Cohort Group (Tap to Join):', marginX + 3, y + 4.8);

  const waUrlDisplay = 'chat.whatsapp.com/EOwY4saMGcyJ92J3PyrgKX';
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(7.0);
  pdf.setTextColor(21, 128, 61); // #15803D
  pdf.text(waUrlDisplay, pageWidth - marginX - 3, y + 4.8, { align: 'right' });

  // Make the entire green bar clickable inside PDF viewers
  pdf.link(marginX, y, contentWidth, waBoxH, { url: OFFICIAL_WHATSAPP_GROUP_URL });
  y += waBoxH + 3.6;

  // --- SIGNATURE BLOCK + VECTOR QR VERIFICATION ---
  ensureSpace(28);
  const sigTopY = y;

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(8.7);
  pdf.setTextColor(...inkPrimary);
  pdf.text('Sincerely,', marginX, sigTopY);

  const lineY = sigTopY + 10.5;
  const sigColWidth = 54;
  const sigGap = 10;
  const acceptX = marginX + sigColWidth + sigGap;

  pdf.setDrawColor(...inkMuted);
  pdf.setLineWidth(0.3);
  pdf.line(marginX, lineY, marginX + sigColWidth, lineY);
  pdf.line(acceptX, lineY, acceptX + sigColWidth, lineY);

  pdf.setFont(headingFont, 'bold');
  pdf.setFontSize(8.6);
  pdf.setTextColor(...inkPrimary);
  pdf.text(sanitizePdfText(offer.signatoryName), marginX, lineY + 3.9);
  pdf.text(
    sanitizePdfText(
      pdf.splitTextToSize(`Accepted by: ${offer.name}`, sigColWidth)[0] || `Accepted by: ${offer.name}`
    ),
    acceptX,
    lineY + 3.9
  );

  pdf.setFont(bodyFont, 'normal');
  pdf.setFontSize(7.6);
  pdf.setTextColor(...inkSecondary);
  pdf.text(sanitizePdfText(offer.signatoryTitle), marginX, lineY + 7.5);
  pdf.text('Signature & Date', acceptX, lineY + 7.5);

  pdf.setTextColor(...inkMuted);
  pdf.text(sanitizePdfText(offer.companyName), marginX, lineY + 11.0);

  // Right-aligned crisp vector QR verification box (24mm for fast mobile scan)
  const qrBoxSize = 24;
  const qrQuietModules = 2;
  const totalModules = qrMatrix.size + qrQuietModules * 2;
  const moduleSize = qrBoxSize / totalModules;
  const qrX = pageWidth - marginX - qrBoxSize - 1.2;
  const qrY = sigTopY - 4.0;

  // Frame + clean white quiet zone
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(...borderLight);
  pdf.setLineWidth(0.3);
  pdf.rect(qrX - 1.2, qrY - 1.2, qrBoxSize + 2.4, qrBoxSize + 2.4, 'FD');

  // Vector QR modules (infinitely crisp at any zoom or print DPI)
  pdf.setFillColor(...inkPrimary);
  for (let r = 0; r < qrMatrix.size; r++) {
    for (let c = 0; c < qrMatrix.size; c++) {
      if (qrMatrix.isDark(r, c)) {
        pdf.rect(
          qrX + (c + qrQuietModules) * moduleSize,
          qrY + (r + qrQuietModules) * moduleSize,
          moduleSize + 0.015,
          moduleSize + 0.015,
          'F'
        );
      }
    }
  }

  // Clickable hyperlink directly over the QR code inside PDF viewers
  pdf.link(qrX - 1.2, qrY - 1.2, qrBoxSize + 2.4, qrBoxSize + 2.4, { url: verification.url });

  const qrCenterX = qrX + qrBoxSize / 2;
  pdf.setFont(bodyFont, 'bold');
  pdf.setFontSize(6.6);
  pdf.setTextColor(...accent);
  pdf.text('SCAN TO VERIFY', qrCenterX, qrY + qrBoxSize + 3.4, { align: 'center' });

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.4);
  pdf.setTextColor(...inkSecondary);
  pdf.text(verification.code, qrCenterX, qrY + qrBoxSize + 6.2, { align: 'center' });

  y = Math.max(lineY + 13, qrY + qrBoxSize + 7.5);

  drawFooter(pageNumber);

  return pdf;
}

export function getOfferPdfFilename(offer: Pick<ResolvedOffer, 'name' | 'offerRef'>): string {
  return `Offer_Letter_${sanitizeFilename(offer.name)}_${sanitizeFilename(offer.offerRef)}.pdf`;
}

export async function downloadOfferPdf(offer: ResolvedOffer): Promise<string> {
  const banner = await loadBannerDataUrl();
  const pdf = buildOfferPdfDoc(offer, banner);
  const filename = getOfferPdfFilename(offer);
  pdf.save(filename);
  return filename;
}

export async function downloadBulkOfferZip(
  offers: ResolvedOffer[],
  companyName: string
): Promise<string> {
  const banner = await loadBannerDataUrl();
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const offer of offers) {
    const pdf = buildOfferPdfDoc(offer, banner);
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
