import React, { useMemo } from 'react';
import { OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';
import { buildVerificationUrl, createQrMatrix } from '../lib/verification';
import { ResolvedOffer } from '../types';

interface OfferLetterPreviewProps {
  offer: ResolvedOffer;
  compact?: boolean;
  className?: string;
}

export const OfferLetterPreview: React.FC<OfferLetterPreviewProps> = ({
  offer,
  compact = false,
  className = '',
}) => {
  const isEditorial = offer.letterStyle === 'editorial';
  const accent = offer.accentColor || '#0F172A';

  const summaryRows = [
    ['Program / Role', offer.role],
    ['Focus Area', offer.department],
    ['Start Date', offer.startDateFormatted],
    ['Duration', offer.duration],
    ['Work Mode', offer.workMode],
    ['Daily Commitment', offer.workingHours],
    ['Merit Stipend', offer.stipend],
    ['Lead / Contact', offer.reportingTo],
  ].filter(([, val]) => Boolean(val && val.trim()));

  const fontClass = isEditorial ? 'font-serif' : 'font-sans';

  const { verification, qrPath, qrViewSize } = useMemo(() => {
    const v = buildVerificationUrl(offer);
    const matrix = createQrMatrix(v.url);
    const quiet = 2;
    const total = matrix.size + quiet * 2;
    const parts: string[] = [];
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (matrix.isDark(r, c)) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return { verification: v, qrPath: parts.join(''), qrViewSize: total };
  }, [
    offer.offerRef,
    offer.name,
    offer.email,
    offer.role,
    offer.companyName,
    offer.startDateFormatted,
    offer.duration,
    offer.workMode,
    offer.issueDateFormatted,
    offer.signatoryName,
  ]);
  const padClass = compact
    ? 'px-6 py-4 text-[10.5px] leading-[1.46]'
    : 'px-8 py-6 text-[11.5px] leading-[1.5]';

  return (
    <div
      className={`bg-white text-[#0F172A] shadow-sm border border-[#E2E8F0] w-full max-w-[794px] mx-auto overflow-hidden flex flex-col ${fontClass} ${className}`}
      style={{ aspectRatio: compact ? undefined : '210 / 297' }}
    >
      {/* Full-bleed Official SarlaYash Banner */}
      <div className="w-full bg-[#08080A] shrink-0">
        <img
          src={OFFICIAL_BANNER_URL}
          alt={offer.companyName || 'SarlaYash Learning Solutions LLP'}
          referrerPolicy="no-referrer"
          className="w-full h-auto block object-cover"
          style={{ aspectRatio: '1247 / 333' }}
        />
        <div className="h-[3px] w-full bg-[#CAA040]" />
      </div>

      <div className={`${padClass} flex flex-col flex-1 justify-between`}>
        <div>
          {/* Compact organization & reference header */}
          <header className="flex items-start justify-between gap-4 pb-3 mb-4 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2.5 min-w-0">
              {offer.logoDataUrl && (
                <img
                  src={offer.logoDataUrl}
                  alt={offer.companyName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 object-contain shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold tracking-tight truncate" style={{ color: accent }}>
                  {offer.companyName || 'SarlaYash Learning Solutions LLP'}
                </div>
                {offer.companyTagline && (
                  <div className="text-[10px] text-[#475569] truncate">
                    {offer.companyTagline}
                  </div>
                )}
              </div>
            </div>
            <div className="text-right text-[9.5px] leading-[1.45] text-[#64748B] shrink-0">
              <div>Date: {offer.issueDateFormatted}</div>
              <div className="font-mono tabular-nums">Reference: {offer.offerRef}</div>
            </div>
          </header>

          {/* Recipient */}
          <div className="mb-3">
            <div className="font-semibold text-[12px] text-[#0F172A]">{offer.name}</div>
            <div className="text-[10.5px] text-[#475569]">{offer.email}</div>
          </div>

          {/* Subject line */}
          {isEditorial ? (
            <div
              className="font-semibold text-[12.5px] pb-1 mb-3 border-b"
              style={{ color: accent, borderColor: accent }}
            >
              {offer.subjectLine}
            </div>
          ) : (
            <div
              className="px-3 py-1.5 mb-3 font-semibold text-[11.5px]"
              style={{ backgroundColor: `${accent}0F`, color: accent }}
            >
              {offer.subjectLine}
            </div>
          )}

          {/* Body */}
          <p className="mb-2">{offer.greeting}</p>
          <p className="mb-3 text-[#1E293B]">{offer.openingParagraph}</p>

          {/* Terms schedule */}
          <div className={`mb-3 ${isEditorial ? 'border-y border-[#CBD5E1]' : 'border border-[#E2E8F0]'}`}>
            {summaryRows.map(([label, value], idx) => (
              <div
                key={label}
                className={`grid grid-cols-[31%_69%] px-2.5 py-1 text-[10px] leading-[1.38] ${
                  idx > 0 ? 'border-t border-[#E2E8F0]' : ''
                } ${!isEditorial && idx % 2 === 0 ? 'bg-[#F8FAFC]' : 'bg-white'}`}
              >
                <span className="font-semibold text-[#475569]">{label}</span>
                <span className="text-[#0F172A]">{value}</span>
              </div>
            ))}
          </div>

          {offer.responsibilitiesParagraph && (
            <p className="mb-3 text-[#1E293B]">{offer.responsibilitiesParagraph}</p>
          )}

          {/* Terms bullets */}
          {offer.termsBullets.length > 0 && (
            <div className="mb-3">
              <div className="font-semibold text-[10.5px] mb-1" style={{ color: accent }}>
                Terms &amp; Conditions
              </div>
              <ul className="space-y-1 pl-0">
                {offer.termsBullets.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-[10px] leading-[1.42] text-[#1E293B]">
                    <span
                      className="mt-[5px] h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accent }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {offer.customNote && (
            <div className="mb-3 pt-1.5 border-t border-[#F1F5F9]">
              <div className="font-semibold text-[10px] mb-0.5" style={{ color: accent }}>
                Additional Note
              </div>
              <p className="italic text-[10px] text-[#475569]">{offer.customNote}</p>
            </div>
          )}

          <p className="mb-4 text-[#1E293B]">{offer.closingParagraph}</p>

          {/* Signature block + QR Verification */}
          <div className="mt-3 flex items-end justify-between gap-5">
            <div className="flex-1 min-w-0">
              <div className="text-[11px] text-[#0F172A] mb-7">Sincerely,</div>
              <div className="grid grid-cols-2 gap-6">
                <div className="min-w-0">
                  <div className="border-t border-[#64748B] pt-1">
                    <div className="font-semibold text-[10.5px] text-[#0F172A] truncate">
                      {offer.signatoryName || 'Kapil Narula'}
                    </div>
                    <div className="text-[9px] text-[#475569] truncate">{offer.signatoryTitle}</div>
                    <div className="text-[9px] text-[#64748B] truncate">{offer.companyName}</div>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="border-t border-[#64748B] pt-1">
                    <div className="font-semibold text-[10.5px] text-[#0F172A] truncate">
                      Accepted by: {offer.name}
                    </div>
                    <div className="text-[9px] text-[#475569]">Signature &amp; Date</div>
                  </div>
                </div>
              </div>
            </div>

            <a
              href={`#verify=${verification.token}`}
              className="shrink-0 flex flex-col items-center group"
              title="Preview QR verification page"
            >
              <div className="p-1 bg-white border border-[#CBD5E1] rounded group-hover:border-[#0F172A] transition-colors">
                <svg
                  viewBox={`0 0 ${qrViewSize} ${qrViewSize}`}
                  className={compact ? 'w-[60px] h-[60px] block' : 'w-[74px] h-[74px] block'}
                  role="img"
                  aria-label={`QR verification code ${verification.code}`}
                  shapeRendering="crispEdges"
                >
                  <rect width={qrViewSize} height={qrViewSize} fill="#FFFFFF" />
                  <path d={qrPath} fill="#0F172A" />
                </svg>
              </div>
              <span className="text-[7.5px] font-bold tracking-wider uppercase mt-1" style={{ color: accent }}>
                Scan to Verify
              </span>
              <span className="font-mono text-[7.5px] text-[#475569] tabular-nums">
                {verification.code}
              </span>
            </a>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-4 pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-4 text-[9px] text-[#64748B]">
          <span className="truncate">
            {[offer.companyName, offer.companyWebsite, offer.companyEmail].filter(Boolean).join(' · ')}
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
            Ref: {offer.offerRef} · Verify: {verification.code}
          </span>
        </footer>
      </div>
    </div>
  );
};
