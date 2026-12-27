import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Mail,
  Plus,
} from 'lucide-react';
import {
  buildGmailComposeHref,
  buildMailtoHref,
  resolveOfferForIntern,
} from '../lib/defaults';
import { InternRecord, OfferTemplate } from '../types';
import { OfferLetterPreview } from './OfferLetterPreview';

interface DispatchViewProps {
  interns: InternRecord[];
  template: OfferTemplate;
  onDownloadPdf: (intern: InternRecord) => Promise<void>;
  onMarkSent: (intern: InternRecord) => Promise<void>;
  onEmailAction: (intern: InternRecord, channel: 'mailto' | 'gmail' | 'copy_body' | 'copy_subject') => void;
  onGoToInterns: () => void;
}

export const DispatchView: React.FC<DispatchViewProps> = ({
  interns,
  template,
  onDownloadPdf,
  onMarkSent,
  onEmailAction,
  onGoToInterns,
}) => {
  const [showAll, setShowAll] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState<'subject' | 'body' | null>(null);

  const queue = useMemo(
    () => (showAll ? interns : interns.filter((i) => i.status !== 'sent')),
    [interns, showAll]
  );

  const safeIndex = queue.length > 0 ? Math.min(activeIndex, queue.length - 1) : 0;
  const activeIntern = queue[safeIndex] || null;

  const sentCount = interns.filter((i) => i.status === 'sent').length;
  const pendingCount = interns.length - sentCount;

  const copyText = async (value: string, key: 'subject' | 'body', intern: InternRecord) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      onEmailAction(intern, key === 'subject' ? 'copy_subject' : 'copy_body');
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // ignore
    }
  };

  if (interns.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg px-6 py-20 text-center">
        <h2 className="text-[17px] font-semibold text-[#0F172A]">Your dispatch queue is empty</h2>
        <p className="text-[14px] text-[#64748B] mt-1.5 max-w-md mx-auto">
          Add interns with their name and email address first, then return here to download PDFs and send offers one by one.
        </p>
        <button
          type="button"
          onClick={onGoToInterns}
          className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Interns
        </button>
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg px-6 py-20 text-center">
        <CheckCircle2 className="w-10 h-10 text-[#15803D] mx-auto mb-3" />
        <h2 className="text-[18px] font-semibold text-[#0F172A]">All offer letters sent</h2>
        <p className="text-[14px] text-[#64748B] mt-1.5 max-w-md mx-auto">
          Every intern in your list ({sentCount}) has been marked as sent. You can still review or re-download any letter.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="px-4 py-2 text-[13px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
          >
            Review Sent Letters
          </button>
          <button
            type="button"
            onClick={onGoToInterns}
            className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer"
          >
            Back to Interns
          </button>
        </div>
      </div>
    );
  }

  const offer = resolveOfferForIntern(template, activeIntern!);
  const mailtoHref = buildMailtoHref(offer);
  const gmailHref = buildGmailComposeHref(offer);

  return (
    <div className="space-y-5">
      {/* Top progress header */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <span className="font-semibold text-[#0F172A] tabular-nums">
            Intern {safeIndex + 1} of {queue.length}
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="text-[#64748B] tabular-nums">
            {pendingCount} pending · {sentCount} sent
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowAll((v) => !v);
              setActiveIndex(0);
            }}
            className="px-3 py-1.5 text-[12px] font-medium text-[#475569] bg-[#F1F5F9] rounded-md hover:bg-[#E2E8F0] cursor-pointer whitespace-nowrap shrink-0"
          >
            {showAll ? 'Show Pending Only' : 'Show All Interns'}
          </button>
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            className="p-1.5 text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            aria-label="Previous intern"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={safeIndex >= queue.length - 1}
            onClick={() => setActiveIndex((i) => Math.min(queue.length - 1, i + 1))}
            className="p-1.5 text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            aria-label="Next intern"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main split */}
      <div className="grid xl:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Left guided steps + recipient list */}
        <div className="space-y-5">
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
            <div>
              <div className="font-mono text-[11.5px] text-[#64748B] tabular-nums">{activeIntern!.offerRef}</div>
              <h2 className="text-[18px] font-bold text-[#0F172A] mt-0.5">{activeIntern!.name}</h2>
              <div className="text-[13px] text-[#475569]">{activeIntern!.email}</div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => onDownloadPdf(activeIntern!)}
                className="w-full h-[40px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-medium text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                1. Download Offer PDF
              </button>

              <a
                href={mailtoHref}
                onClick={() => onEmailAction(activeIntern!, 'mailto')}
                className="w-full h-[40px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors"
              >
                <Mail className="w-4 h-4" />
                2. Open in Mail App
              </a>

              <a
                href={gmailHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onEmailAction(activeIntern!, 'gmail')}
                className="w-full h-[40px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-medium text-[#1E3A8A] bg-white border border-[#BFDBFE] rounded-md hover:bg-[#EFF6FF] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Compose in Gmail Web
              </a>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyText(offer.emailSubject, 'subject', activeIntern!)}
                  className="h-[36px] px-3 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                >
                  {copied === 'subject' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'subject' ? 'Copied' : 'Copy Subject'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(offer.emailBody, 'body', activeIntern!)}
                  className="h-[36px] px-3 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                >
                  {copied === 'body' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'body' ? 'Copied' : 'Copy Body'}
                </button>
              </div>
            </div>

            {activeIntern!.status !== 'sent' ? (
              <div className="pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={async () => {
                    await onMarkSent(activeIntern!);
                  }}
                  className="w-full h-[40px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  3. Mark Sent &amp; Continue
                </button>
              </div>
            ) : (
              <div className="pt-3 border-t border-[#E2E8F0] text-[13px] font-medium text-[#15803D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Already marked as sent
              </div>
            )}
          </div>

          {/* Queue list */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] text-[12.5px] font-semibold text-[#334155]">
              Queue ({queue.length})
            </div>
            <div className="max-h-[280px] overflow-y-auto divide-y divide-[#F1F5F9]">
              {queue.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    idx === safeIndex ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#0F172A] truncate">{item.name}</div>
                    <div className="text-[11.5px] text-[#64748B] truncate">{item.email}</div>
                  </div>
                  <span
                    className={`text-[11.5px] font-medium shrink-0 ${
                      item.status === 'sent'
                        ? 'text-[#15803D]'
                        : item.status === 'downloaded'
                        ? 'text-[#1E3A8A]'
                        : 'text-[#B45309]'
                    }`}
                  >
                    {item.status === 'sent'
                      ? 'Sent'
                      : item.status === 'downloaded'
                      ? 'PDF'
                      : 'Pending'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right live preview */}
        <div className="bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg p-5 lg:p-7 overflow-x-auto">
          <OfferLetterPreview offer={offer} />
        </div>
      </div>
    </div>
  );
};
