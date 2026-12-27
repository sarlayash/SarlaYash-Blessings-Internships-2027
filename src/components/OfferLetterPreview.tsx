import React from 'react';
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
  const isModern = offer.letterStyle === 'modern';
  const accent = offer.accentColor || '#0F172A';

  const summaryRows = [
    ['Position', offer.role],
    ['Department', offer.department],
    ['Start Date', offer.startDateFormatted],
    ['Duration', offer.duration],
    ['Work Mode', `${offer.workMode} — ${offer.location}`],
    ['Stipend', offer.stipend],
    ['Working Hours', offer.workingHours],
    ['Reporting To', offer.reportingTo],
  ].filter(([, val]) => Boolean(val && val.trim()));

  const fontClass = isEditorial ? 'font-serif' : 'font-sans';
  const padClass = compact ? 'px-7 py-6 text-[11px] leading-[1.52]' : 'px-10 py-9 text-[12.5px] leading-[1.58]';

  return (
    <div
      className={`bg-white text-[#0F172A] shadow-sm border border-[#E2E8F0] w-full max-w-[794px] mx-auto overflow-hidden ${fontClass} ${className}`}
      style={{ aspectRatio: compact ? undefined : '210 / 297' }}
    >
      {/* Top letterhead bar */}
      {offer.letterStyle === 'executive' && (
        <div className="h-[6px] w-full" style={{ backgroundColor: accent }} />
      )}
      {isEditorial && (
        <div className="h-[3px] w-full" style={{ backgroundColor: accent }} />
      )}

      <div className={`${padClass} flex flex-col min-h-full justify-between`}>
        <div>
          {/* HEADER */}
          {isEditorial ? (
            <header className="text-center pb-4 mb-5 border-b border-double border-b-[3px]" style={{ borderColor: accent }}>
              {offer.logoDataUrl && (
                <img
                  src={offer.logoDataUrl}
                  alt={offer.companyName}
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 object-contain mx-auto mb-2.5"
                />
              )}
              <div
                className="text-[20px] font-bold tracking-[0.06em] uppercase"
                style={{ color: accent }}
              >
                {offer.companyName || 'Organization Name'}
              </div>
              {offer.companyTagline && (
                <div className="text-[11px] italic text-[#475569] mt-0.5">
                  {offer.companyTagline}
                </div>
              )}
              <div className="text-[10px] text-[#64748B] mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                {[offer.companyAddress, offer.companyPhone, offer.companyEmail]
                  .filter(Boolean)
                  .map((item, idx, arr) => (
                    <React.Fragment key={idx}>
                      <span>{item}</span>
                      {idx < arr.length - 1 && <span aria-hidden="true">·</span>}
                    </React.Fragment>
                  ))}
              </div>
            </header>
          ) : isModern ? (
            <header className="pb-4 mb-5 border-b border-[#E2E8F0]">
              <div className="w-10 h-[3px] mb-3.5" style={{ backgroundColor: accent }} />
              <div className="flex items-start justify-between gap-6">
                <div className="flex items-center gap-3.5 min-w-0">
                  {offer.logoDataUrl && (
                    <img
                      src={offer.logoDataUrl}
                      alt={offer.companyName}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 object-contain shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[18px] font-bold tracking-tight text-[#0F172A] truncate">
                      {offer.companyName || 'Organization Name'}
                    </div>
                    {offer.companyTagline && (
                      <div className="text-[11px] text-[#475569] mt-0.5 truncate">
                        {offer.companyTagline}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right text-[10px] leading-[1.45] text-[#64748B] shrink-0 max-w-[46%]">
                  {offer.companyAddress && <div>{offer.companyAddress}</div>}
                  {(offer.companyEmail || offer.companyPhone) && (
                    <div>{[offer.companyEmail, offer.companyPhone].filter(Boolean).join(' · ')}</div>
                  )}
                  {offer.companyWebsite && <div>{offer.companyWebsite}</div>}
                </div>
              </div>
            </header>
          ) : (
            <header
              className="flex items-start justify-between gap-6 pb-4 mb-5 border-b-[1.5px]"
              style={{ borderColor: accent }}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {offer.logoDataUrl && (
                  <img
                    src={offer.logoDataUrl}
                    alt={offer.companyName}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 object-contain shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div
                    className="text-[18px] font-bold tracking-tight truncate"
                    style={{ color: accent }}
                  >
                    {offer.companyName || 'Organization Name'}
                  </div>
                  {offer.companyTagline && (
                    <div className="text-[11px] text-[#475569] mt-0.5 truncate">
                      {offer.companyTagline}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-right text-[10px] leading-[1.45] text-[#64748B] shrink-0 max-w-[46%]">
                {offer.companyAddress && <div>{offer.companyAddress}</div>}
                {(offer.companyEmail || offer.companyPhone) && (
                  <div>{[offer.companyEmail, offer.companyPhone].filter(Boolean).join(' · ')}</div>
                )}
                {offer.companyWebsite && <div>{offer.companyWebsite}</div>}
              </div>
            </header>
          )}

          {/* META ROW */}
          <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-4">
            <span>Date: {offer.issueDateFormatted}</span>
            <span className="font-mono tabular-nums text-[10.5px]">Reference: {offer.offerRef}</span>
          </div>

          {/* RECIPIENT */}
          <div className="mb-4">
            <div className="font-semibold text-[13px] text-[#0F172A]">{offer.name}</div>
            <div className="text-[11.5px] text-[#475569]">{offer.email}</div>
          </div>

          {/* SUBJECT */}
          {isEditorial ? (
            <div
              className="font-semibold text-[13.5px] pb-1.5 mb-4 border-b border-[#E2E8F0]"
              style={{ color: accent }}
            >
              {offer.subjectLine}
            </div>
          ) : (
            <div
              className="px-3.5 py-2 mb-4 font-semibold text-[12.5px]"
              style={{
                backgroundColor: `${accent}0F`,
                color: accent,
              }}
            >
              {offer.subjectLine}
            </div>
          )}

          {/* BODY */}
          <p className="mb-2.5">{offer.greeting}</p>
          <p className="mb-4 text-[#1E293B]">{offer.openingParagraph}</p>

          {/* TERMS SCHEDULE */}
          <div
            className={`mb-4 ${
              isEditorial
                ? 'border-y border-[#CBD5E1]'
                : 'border border-[#E2E8F0]'
            }`}
          >
            {summaryRows.map(([label, value], idx) => (
              <div
                key={label}
                className={`grid grid-cols-[34%_66%] px-3 py-1.5 text-[11px] ${
                  idx > 0 ? 'border-t border-[#E2E8F0]' : ''
                } ${!isEditorial && idx % 2 === 0 ? 'bg-[#F8FAFC]' : 'bg-white'}`}
              >
                <span className="font-semibold text-[#475569]">{label}</span>
                <span className="text-[#0F172A]">{value}</span>
              </div>
            ))}
          </div>

          {offer.responsibilitiesParagraph && (
            <p className="mb-4 text-[#1E293B]">{offer.responsibilitiesParagraph}</p>
          )}

          {/* TERMS BULLETS */}
          {offer.termsBullets.length > 0 && (
            <div className="mb-4">
              <div className="font-semibold text-[11.5px] mb-1.5" style={{ color: accent }}>
                Terms &amp; Conditions
              </div>
              <ul className="space-y-1.5 pl-0">
                {offer.termsBullets.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[11.5px] text-[#1E293B]">
                    <span
                      className="mt-[6px] h-1.5 w-1.5 rounded-full shrink-0"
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
            <div className="mb-4 pt-2 border-t border-[#F1F5F9]">
              <div className="font-semibold text-[11px] mb-1" style={{ color: accent }}>
                Additional Note
              </div>
              <p className="italic text-[11.5px] text-[#475569]">{offer.customNote}</p>
            </div>
          )}

          <p className="mb-6 text-[#1E293B]">{offer.closingParagraph}</p>

          {/* SIGNATURES */}
          <div className="mt-5">
            <div className="text-[12px] text-[#0F172A] mb-9">Sincerely,</div>
            <div className="grid grid-cols-2 gap-10">
              <div>
                <div className="border-t border-[#64748B] pt-1.5">
                  <div className="font-semibold text-[12px] text-[#0F172A]">
                    {offer.signatoryName || 'Authorized Signatory'}
                  </div>
                  <div className="text-[10.5px] text-[#475569]">
                    {offer.signatoryTitle}
                  </div>
                  <div className="text-[10px] text-[#64748B]">
                    {offer.companyName}
                  </div>
                </div>
              </div>
              <div>
                <div className="border-t border-[#64748B] pt-1.5">
                  <div className="font-semibold text-[12px] text-[#0F172A]">
                    Accepted by: {offer.name}
                  </div>
                  <div className="text-[10.5px] text-[#475569]">
                    Signature &amp; Date
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <footer className="mt-8 pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between gap-4 text-[9.5px] text-[#64748B]">
          <span className="truncate">
            {[offer.companyName, offer.companyWebsite, offer.companyEmail]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
            Ref: {offer.offerRef}
          </span>
        </footer>
      </div>
    </div>
  );
};
