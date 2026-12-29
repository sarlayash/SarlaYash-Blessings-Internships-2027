import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileText,
  List,
  Mail,
  Plus,
  Send,
} from 'lucide-react';
import {
  buildGmailComposeHref,
  buildMailtoHref,
  formatShortDateTime,
  resolveOfferForIntern,
} from '../lib/defaults';
import { ADMIN_EMAIL } from '../lib/firebase';
import { useDeviceMode } from '../lib/deviceMode';
import { getOfferPdfFilename } from '../lib/pdfGenerator';
import { InternRecord, OfferTemplate } from '../types';
import { OfferLetterPreview } from './OfferLetterPreview';

interface DispatchViewProps {
  interns: InternRecord[];
  template: OfferTemplate;
  focusedIds: string[];
  onClearFocus: () => void;
  onDownloadPdf: (intern: InternRecord) => Promise<void>;
  onDownloadZip: (interns: InternRecord[]) => Promise<void>;
  onMarkSent: (intern: InternRecord) => Promise<void>;
  onMarkSentBatch: (interns: InternRecord[]) => Promise<void>;
  onEmailAction: (
    intern: InternRecord,
    channel: 'mailto' | 'gmail' | 'copy_body' | 'copy_subject'
  ) => void;
  onGoToInterns: () => void;
}

export const DispatchView: React.FC<DispatchViewProps> = ({
  interns,
  template,
  focusedIds,
  onClearFocus,
  onDownloadPdf,
  onDownloadZip,
  onMarkSent,
  onMarkSentBatch,
  onEmailAction,
  onGoToInterns,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [showAll, setShowAll] = useState(false);
  const [mode, setMode] = useState<'individual' | 'batch'>('individual');
  const [previewTab, setPreviewTab] = useState<'letter' | 'email'>('email');
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState<'subject' | 'body' | 'email' | null>(null);
  const [zipping, setZipping] = useState(false);
  const [confirmMarkAll, setConfirmMarkAll] = useState(false);

  const focusedSet = useMemo(() => new Set(focusedIds), [focusedIds]);

  useEffect(() => {
    setActiveIndex(0);
    setConfirmMarkAll(false);
    if (focusedIds.length === 1) {
      setMode('individual');
      setShowAll(true);
    } else if (focusedIds.length > 1) {
      setMode('batch');
      setShowAll(true);
    }
  }, [focusedIds.join(',')]);

  const isDispatched = (status: InternRecord['status']) =>
    status === 'sent' || status === 'acknowledged' || status === 'accepted';

  const queue = useMemo(() => {
    if (focusedSet.size > 0) {
      return interns.filter((i) => focusedSet.has(i.id));
    }
    return showAll ? interns : interns.filter((i) => !isDispatched(i.status) && !i.revoked);
  }, [interns, showAll, focusedSet]);

  const safeIndex = queue.length > 0 ? Math.min(activeIndex, queue.length - 1) : 0;
  const activeIntern = queue[safeIndex] || null;

  const sentCount = interns.filter((i) => isDispatched(i.status) && !i.revoked).length;
  const pendingCount = interns.filter((i) => !isDispatched(i.status) && !i.revoked).length;
  const unsentInQueue = queue.filter((i) => !isDispatched(i.status) && !i.revoked);

  const copyText = async (
    value: string,
    key: 'subject' | 'body' | 'email',
    intern: InternRecord
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      if (key === 'subject') onEmailAction(intern, 'copy_subject');
      if (key === 'body') onEmailAction(intern, 'copy_body');
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleDownloadAllZip = async () => {
    if (queue.length === 0) return;
    setZipping(true);
    try {
      await onDownloadZip(queue);
    } finally {
      setZipping(false);
    }
  };

  const handleMarkSentAndAdvance = async (intern: InternRecord) => {
    const isShowingAllOrFocused = showAll || focusedSet.size > 0;
    await onMarkSent(intern);
    if (isShowingAllOrFocused && safeIndex < queue.length - 1) {
      setActiveIndex(safeIndex + 1);
    }
  };

  if (interns.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg px-6 py-20 text-center">
        <h2 className="text-[17px] font-semibold text-[#0F172A]">Your dispatch queue is empty</h2>
        <p className="text-[14px] text-[#64748B] mt-1.5 max-w-md mx-auto">
          Add interns with their name and email address first, then return here to preview letters and send offers individually or in bulk.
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
          Every intern in your list ({sentCount}) has been marked as sent. You can still review, re-download, or resend any letter.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {focusedSet.size > 0 && (
            <button
              type="button"
              onClick={onClearFocus}
              className="px-4 py-2 text-[13px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              Show Pending Queue
            </button>
          )}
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
  const gmailHref = buildGmailComposeHref(offer, ADMIN_EMAIL);
  const pdfFilename = getOfferPdfFilename(offer);
  const mailtoTooLong = mailtoHref.length > 1950;

  return (
    <div className="space-y-5">
      {/* Top progress + mode header */}
      <div className={`bg-white border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'px-3.5 py-3' : 'px-5 py-3.5'} flex flex-wrap items-center justify-between gap-2.5 sm:gap-3`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <span className="font-semibold text-[#0F172A] tabular-nums">
            {focusedSet.size > 0
              ? `Selected (${queue.length})`
              : mode === 'individual'
              ? `Intern ${safeIndex + 1} of ${queue.length}`
              : `${queue.length} in queue`}
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="text-[#64748B] tabular-nums">
            {pendingCount} pending · {sentCount} sent
          </span>
          <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">·</span>
          <span className="text-[12px] font-mono text-[#334155] hidden sm:inline">
            From: {ADMIN_EMAIL}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            <button
              type="button"
              onClick={() => setMode('individual')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium rounded cursor-pointer whitespace-nowrap ${
                mode === 'individual'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Preview &amp; Send
            </button>
            <button
              type="button"
              onClick={() => setMode('batch')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium rounded cursor-pointer whitespace-nowrap ${
                mode === 'batch'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              All ({queue.length})
            </button>
          </div>

          {focusedSet.size > 0 ? (
            <button
              type="button"
              onClick={() => {
                onClearFocus();
                setShowAll(false);
                setActiveIndex(0);
              }}
              className="px-3 py-1.5 text-[12px] font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md hover:bg-[#DBEAFE] cursor-pointer whitespace-nowrap"
            >
              Show All Pending
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowAll((v) => !v);
                setActiveIndex(0);
              }}
              className="px-3 py-1.5 text-[12px] font-medium text-[#475569] bg-[#F1F5F9] rounded-md hover:bg-[#E2E8F0] cursor-pointer whitespace-nowrap"
            >
              {showAll ? 'Pending Only' : 'Include Sent'}
            </button>
          )}

          {mode === 'individual' && (
            <div className="flex items-center gap-1">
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
          )}
        </div>
      </div>

      {/* Batch / Send to All Mode */}
      {mode === 'batch' ? (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Send to {queue.length === 1 ? '1 intern' : `all ${queue.length} interns`} from {ADMIN_EMAIL}
              </h2>
              <p className="text-[12.5px] text-[#64748B] mt-0.5">
                Download all PDFs once as a ZIP, then click <strong>Send Gmail</strong> on each row (draft opens pre-filled from your admin Gmail) and mark sent when dispatched.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!isMobileMode && (
                <button
                  type="button"
                  disabled={zipping}
                  onClick={handleDownloadAllZip}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md hover:bg-[#E2E8F0] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  {zipping ? 'Preparing ZIP…' : `Download PDFs ZIP (${queue.length})`}
                </button>
              )}
              {unsentInQueue.length > 0 && !confirmMarkAll && (
                <button
                  type="button"
                  onClick={() => setConfirmMarkAll(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark All Sent ({unsentInQueue.length})
                </button>
              )}
              {confirmMarkAll && (
                <div className="inline-flex items-center gap-1.5 bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-1 rounded-md">
                  <span className="text-[12px] text-[#166534] font-medium">
                    Confirm {unsentInQueue.length} sent?
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await onMarkSentBatch(unsentInQueue);
                      setConfirmMarkAll(false);
                    }}
                    className="px-2.5 py-1 text-[12px] font-medium text-white bg-[#15803D] rounded hover:bg-[#166534] cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmMarkAll(false)}
                    className="px-2 py-1 text-[12px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {isMobileMode ? (
            <ul className="divide-y divide-[#E2E8F0]">
              {queue.map((item, idx) => {
                const rowOffer = resolveOfferForIntern(template, item);
                const rowGmail = buildGmailComposeHref(rowOffer, ADMIN_EMAIL);
                const statusLabel = item.revoked
                  ? 'Blocked'
                  : item.status === 'accepted'
                  ? 'Accepted'
                  : item.status === 'acknowledged'
                  ? 'Acknowledged'
                  : item.status === 'sent'
                  ? 'Sent'
                  : item.status === 'downloaded'
                  ? 'PDF Ready'
                  : 'Pending';
                return (
                  <li key={item.id} className="p-4 space-y-3 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold text-[#0F172A] break-words">
                          {item.name}
                        </div>
                        <div className="text-[12px] font-mono text-[#64748B] break-all">
                          {item.email}
                        </div>
                        <div className="text-[11.5px] font-mono text-[#475569] mt-0.5">
                          {item.offerRef}
                        </div>
                      </div>
                      <span
                        className={`text-[11.5px] font-semibold shrink-0 ${
                          item.revoked
                            ? 'text-[#991B1B]'
                            : item.status === 'accepted' || item.status === 'sent'
                            ? 'text-[#15803D]'
                            : 'text-[#B45309]'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {item.revoked ? (
                      <div className="text-[12px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded px-3 py-2">
                        Dispatch paused — account is blocked.
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveIndex(idx);
                            setMode('individual');
                          }}
                          className="h-10 inline-flex items-center justify-center gap-1 text-[12px] font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadPdf(item)}
                          className="h-10 inline-flex items-center justify-center gap-1 text-[12px] font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                        <a
                          href={rowGmail}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onEmailAction(item, 'gmail')}
                          className="h-10 inline-flex items-center justify-center gap-1 text-[12px] font-semibold text-white bg-[#0F172A] rounded-md"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Gmail
                        </a>
                      </div>
                    )}
                    {!item.revoked && !isDispatched(item.status) && (
                      <button
                        type="button"
                        onClick={() => onMarkSent(item)}
                        className="w-full h-9 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark as Sent
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-medium text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-3">Intern</th>
                  <th className="py-2.5 px-3">Offer Ref</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                {queue.map((item, idx) => {
                  const rowOffer = resolveOfferForIntern(template, item);
                  const rowGmail = buildGmailComposeHref(rowOffer, ADMIN_EMAIL);
                  const rowMailto = buildMailtoHref(rowOffer);
                  const rowMailtoLong = rowMailto.length > 1950;
                  return (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pl-5 pr-3 min-w-[200px]">
                        <div className="font-medium text-[#0F172A]">{item.name}</div>
                        <div className="text-[12px] font-mono text-[#64748B]">{item.email}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#475569] whitespace-nowrap">
                        {item.offerRef}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div
                          className={`text-[12.5px] font-medium ${
                            item.revoked
                              ? 'text-[#991B1B] font-semibold'
                              : item.status === 'accepted'
                              ? 'text-[#15803D] font-semibold'
                              : item.status === 'acknowledged'
                              ? 'text-[#0369A1]'
                              : item.status === 'sent'
                              ? 'text-[#15803D]'
                              : item.status === 'downloaded'
                              ? 'text-[#1E3A8A]'
                              : 'text-[#B45309]'
                          }`}
                        >
                          {item.revoked
                            ? 'Blocked'
                            : item.status === 'accepted'
                            ? 'Accepted'
                            : item.status === 'acknowledged'
                            ? 'Acknowledged'
                            : item.status === 'sent'
                            ? 'Sent'
                            : item.status === 'downloaded'
                            ? 'PDF Ready'
                            : 'Pending'}
                        </div>
                        {item.emailOpenedAt && !item.revoked && (
                          <div className="text-[11px] text-[#64748B]">
                            Draft opened {formatShortDateTime(item.emailOpenedAt)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveIndex(idx);
                              setMode('individual');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </button>
                          {!item.revoked ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onDownloadPdf(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] cursor-pointer"
                                title={`Download ${getOfferPdfFilename(rowOffer)}`}
                              >
                                <Download className="w-3.5 h-3.5" />
                                PDF
                              </button>
                              <a
                                href={rowGmail}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => onEmailAction(item, 'gmail')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B]"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send Gmail
                              </a>
                              {!rowMailtoLong && (
                                <a
                                  href={rowMailto}
                                  onClick={() => onEmailAction(item, 'mailto')}
                                  className="p-1.5 text-[#475569] hover:text-[#0F172A] border border-[#CBD5E1] rounded hover:bg-[#F8FAFC]"
                                  title="Open in desktop Mail app"
                                  aria-label={`Open mail app draft for ${item.name}`}
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </a>
                              )}
                              {!isDispatched(item.status) && (
                                <button
                                  type="button"
                                  onClick={() => onMarkSent(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded hover:bg-[#DCFCE7] cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Sent
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="px-2.5 py-1 text-[11.5px] font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded">
                              Dispatch paused
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </div>
      ) : (
        /* Individual Preview & Send Mode */
        <div className={isMobileMode ? 'space-y-5' : 'grid xl:grid-cols-[380px_1fr] gap-6 items-start'}>
          {/* Left guided steps + recipient queue */}
          <div className="space-y-5">
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11.5px] text-[#64748B] tabular-nums">
                    {activeIntern!.offerRef}
                  </span>
                  {activeIntern!.emailOpenedAt && (
                    <span className="text-[11px] font-medium text-[#1E3A8A]">
                      Draft opened {formatShortDateTime(activeIntern!.emailOpenedAt)}
                    </span>
                  )}
                </div>
                <h2 className="text-[18px] font-bold text-[#0F172A] mt-0.5">
                  {activeIntern!.name}
                </h2>
                <div className="text-[13px] font-mono text-[#475569] truncate">
                  {activeIntern!.email}
                </div>
              </div>

              {activeIntern!.revoked ? (
                <div className="pt-3 border-t border-[#FECACA] space-y-2">
                  <div className="px-3.5 py-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-[12.5px] text-[#991B1B]">
                    <div className="font-semibold">This user is blocked &amp; offer is revoked</div>
                    <p className="mt-1 leading-relaxed text-[#7F1D1D]">
                      Email dispatch and PDF download are paused. Unblock this user from Security or Interns to restore access.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5 pt-2 border-t border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(activeIntern!)}
                      className="w-full h-[40px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-medium text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      1. Download Offer PDF
                    </button>
                    <div className="text-[11px] font-mono text-[#64748B] text-center break-all px-1">
                      {pdfFilename}
                    </div>

                    <a
                      href={gmailHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onEmailAction(activeIntern!, 'gmail')}
                      className="w-full h-[42px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-semibold text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      2. Send via Gmail
                    </a>
                    <div className="text-[11px] text-[#64748B] text-center break-words">
                      Opens <span className="font-mono break-all">{ADMIN_EMAIL}</span> — attach the PDF and click Send
                    </div>

                    <a
                      href={mailtoHref}
                      onClick={() => onEmailAction(activeIntern!, 'mailto')}
                      className="w-full h-[38px] px-4 inline-flex items-center justify-center gap-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      Open in Default Mail App
                    </a>

                    {mailtoTooLong && (
                      <div className="flex items-start gap-2 px-3 py-2 bg-[#FFFBEB] border border-[#FDE68A] rounded text-[11.5px] text-[#92400E]">
                        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <span>
                          Your email body is long — some desktop mail apps trim it. Prefer <strong>Send via Gmail</strong> or <strong>Copy Body</strong>.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => copyText(offer.email, 'email', activeIntern!)}
                        className="h-[34px] px-2 inline-flex items-center justify-center gap-1 text-[11.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        {copied === 'email' ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copied === 'email' ? 'Copied' : 'Email'}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(offer.emailSubject, 'subject', activeIntern!)}
                        className="h-[34px] px-2 inline-flex items-center justify-center gap-1 text-[11.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        {copied === 'subject' ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copied === 'subject' ? 'Copied' : 'Subject'}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(offer.emailBody, 'body', activeIntern!)}
                        className="h-[34px] px-2 inline-flex items-center justify-center gap-1 text-[11.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        {copied === 'body' ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copied === 'body' ? 'Copied' : 'Body'}
                      </button>
                    </div>
                  </div>

                  {!isDispatched(activeIntern!.status) ? (
                    <div className="pt-3 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={() => handleMarkSentAndAdvance(activeIntern!)}
                        className="w-full h-[40px] px-4 inline-flex items-center justify-center gap-2 text-[13px] font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {safeIndex < queue.length - 1 ? '3. Mark Sent & Next' : '3. Mark Sent'}
                      </button>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-[#E2E8F0] text-[13px] font-medium text-[#15803D] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      {activeIntern!.status === 'accepted'
                        ? 'Offer accepted by learner'
                        : activeIntern!.status === 'acknowledged'
                        ? 'Terms acknowledged by learner'
                        : 'Marked as sent'}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Queue list */}
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between text-[12.5px] font-semibold text-[#334155]">
                <span>Queue ({queue.length})</span>
                <button
                  type="button"
                  onClick={() => setMode('batch')}
                  className="text-[11.5px] font-medium text-[#1E3A8A] hover:underline cursor-pointer"
                >
                  Open full list
                </button>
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
                      <div className="text-[13px] font-medium text-[#0F172A] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11.5px] text-[#64748B] truncate">{item.email}</div>
                    </div>
                    <span
                      className={`text-[11.5px] font-medium shrink-0 ${
                        item.revoked
                          ? 'text-[#991B1B]'
                          : item.status === 'accepted' || item.status === 'sent'
                          ? 'text-[#15803D]'
                          : item.status === 'acknowledged'
                          ? 'text-[#0369A1]'
                          : item.status === 'downloaded'
                          ? 'text-[#1E3A8A]'
                          : 'text-[#B45309]'
                      }`}
                    >
                      {item.revoked
                        ? 'Blocked'
                        : item.status === 'accepted'
                        ? 'Accepted'
                        : item.status === 'acknowledged'
                        ? 'Ack.'
                        : item.status === 'sent'
                        ? 'Sent'
                        : item.status === 'downloaded'
                        ? 'PDF'
                        : item.emailOpenedAt
                        ? 'Draft'
                        : 'Pending'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right live preview (Email Preview + Offer Letter PDF toggle) */}
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-md">
                <button
                  type="button"
                  onClick={() => setPreviewTab('email')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded cursor-pointer ${
                    previewTab === 'email'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Preview
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('letter')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium rounded cursor-pointer ${
                    previewTab === 'letter'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Offer Letter PDF
                </button>
              </div>

              <a
                href={gmailHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onEmailAction(activeIntern!, 'gmail')}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1E3A8A] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Gmail Draft
              </a>
            </div>

            {previewTab === 'email' ? (
              <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-sm">
                <div className={`bg-[#F8FAFC] border-b border-[#E2E8F0] ${isMobileMode ? 'px-4 py-3' : 'px-6 py-4'} space-y-2 text-[12.5px] sm:text-[13px]`}>
                  <div className="flex items-start gap-2.5">
                    <span className="w-14 text-[#64748B] font-medium shrink-0">From</span>
                    <span className="font-mono text-[#0F172A] break-all min-w-0">{ADMIN_EMAIL}</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-14 text-[#64748B] font-medium shrink-0">To</span>
                    <span className="font-mono text-[#0F172A] break-all min-w-0">{offer.email}</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-14 text-[#64748B] font-medium shrink-0">Subject</span>
                    <span className="font-semibold text-[#0F172A] break-words min-w-0">{offer.emailSubject}</span>
                  </div>
                  <div className="flex items-start gap-2.5 pt-1">
                    <span className="w-14 text-[#64748B] font-medium shrink-0">Attach</span>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(activeIntern!)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#CBD5E1] rounded text-[11.5px] sm:text-[12px] font-mono text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer text-left break-all min-w-0"
                    >
                      <Download className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
                      <span className="break-all">{pdfFilename}</span>
                    </button>
                  </div>
                </div>
                <div className={isMobileMode ? 'p-4' : 'p-6'}>
                  <pre className="whitespace-pre-wrap break-words font-sans text-[13px] sm:text-[13.5px] leading-relaxed text-[#1E293B]">
                    {offer.emailBody}
                  </pre>
                </div>
              </div>
            ) : (
              <div className={`bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'p-2.5' : 'p-5 lg:p-7 overflow-x-auto'}`}>
                <OfferLetterPreview offer={offer} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
