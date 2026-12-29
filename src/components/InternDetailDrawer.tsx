import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Mail,
  Printer,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  buildGmailComposeHref,
  buildMailtoHref,
  DURATION_PRESETS,
  EMAIL_REGEX,
  formatShortDateTime,
  resolveOfferForIntern,
} from '../lib/defaults';
import { ADMIN_EMAIL } from '../lib/firebase';
import { useDeviceMode } from '../lib/deviceMode';
import { findDuplicateInternByEmail } from '../lib/internMerge';
import { getOfferPdfFilename } from '../lib/pdfGenerator';
import { InternRecord, OfferTemplate } from '../types';
import { OfferLetterPreview } from './OfferLetterPreview';

interface InternDetailDrawerProps {
  intern: InternRecord | null;
  existingInterns?: InternRecord[];
  template: OfferTemplate;
  isBlocked: boolean;
  syncWarning?: string;
  cloudConfirmed?: boolean;
  onClose: () => void;
  onDownloadPdf: (intern: InternRecord) => Promise<void>;
  onMarkSent: (intern: InternRecord) => Promise<void>;
  onReissue?: (intern: InternRecord) => Promise<void>;
  onSaveOverrides: (
    internId: string,
    updates: Partial<Omit<InternRecord, 'id'>>
  ) => Promise<boolean | void>;
  onRequestDelete: (intern: InternRecord) => void;
  onToggleBlock: (intern: InternRecord, block: boolean) => void;
  onEmailAction: (intern: InternRecord, channel: 'mailto' | 'gmail' | 'copy_body' | 'copy_subject') => void;
}

export const InternDetailDrawer: React.FC<InternDetailDrawerProps> = ({
  intern,
  existingInterns = [],
  template,
  isBlocked,
  syncWarning,
  cloudConfirmed,
  onClose,
  onDownloadPdf,
  onMarkSent,
  onReissue,
  onSaveOverrides,
  onRequestDelete,
  onToggleBlock,
  onEmailAction,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [tab, setTab] = useState<'preview' | 'email' | 'customize'>('preview');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reissuing, setReissuing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleReissueClick = async () => {
    if (!onReissue || !intern || isBlocked) return;
    setReissuing(true);
    try {
      await onReissue(intern);
    } finally {
      setReissuing(false);
    }
  };

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roleOverride, setRoleOverride] = useState('');
  const [departmentOverride, setDepartmentOverride] = useState('');
  const [durationOverride, setDurationOverride] = useState('');
  const [workModeOverride, setWorkModeOverride] = useState('');
  const [locationOverride, setLocationOverride] = useState('');
  const [stipendOverride, setStipendOverride] = useState('');
  const [startDateOverride, setStartDateOverride] = useState('');
  const [customNote, setCustomNote] = useState('');

  useEffect(() => {
    if (!intern) return;
    setName(intern.name || '');
    setEmail(intern.email || '');
    setRoleOverride(intern.roleOverride || '');
    setDepartmentOverride(intern.departmentOverride || '');
    setDurationOverride(intern.durationOverride || '');
    setWorkModeOverride(intern.workModeOverride || '');
    setLocationOverride(intern.locationOverride || '');
    setStipendOverride(intern.stipendOverride || '');
    setStartDateOverride(intern.startDateOverride || '');
    setCustomNote(intern.customNote || '');
    setFormError(null);
    setTab('preview');
  }, [intern?.id]);

  if (!intern) return null;

  const liveIntern: InternRecord = {
    ...intern,
    name: name.trim() || intern.name,
    email: email.trim() || intern.email,
    roleOverride,
    departmentOverride,
    durationOverride,
    workModeOverride,
    locationOverride,
    stipendOverride,
    startDateOverride,
    customNote,
  };

  const offer = resolveOfferForIntern(template, liveIntern);
  const mailtoHref = buildMailtoHref(offer);
  const gmailHref = buildGmailComposeHref(offer, ADMIN_EMAIL);
  const pdfFilename = getOfferPdfFilename(offer);

  const handleCopy = async (text: string, key: 'subject' | 'body' | 'email') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (key === 'subject') onEmailAction(intern, 'copy_subject');
      if (key === 'body') onEmailAction(intern, 'copy_body');
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setFormError('Full name cannot be empty.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }
    const duplicate = findDuplicateInternByEmail(existingInterns, cleanEmail, intern.id);
    if (duplicate) {
      setFormError(
        `${cleanEmail} already belongs to ${duplicate.name} (${duplicate.offerRef}). Duplicate email IDs are not allowed.`
      );
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const ok = await onSaveOverrides(intern.id, {
        name: cleanName,
        email: cleanEmail,
        roleOverride: roleOverride.trim(),
        departmentOverride: departmentOverride.trim(),
        durationOverride: durationOverride.trim(),
        workModeOverride: workModeOverride.trim(),
        locationOverride: locationOverride.trim(),
        stipendOverride: stipendOverride.trim(),
        startDateOverride: startDateOverride.trim(),
        customNote: customNote.trim(),
      });
      if (ok === false) {
        setFormError('Could not save changes. Please verify the name and email are unique.');
      }
    } finally {
      setSaving(false);
    }
  };

  const isDispatched =
    intern.status === 'sent' ||
    intern.status === 'acknowledged' ||
    intern.status === 'accepted';
  const statusLabel =
    intern.status === 'accepted'
      ? 'Offer Accepted'
      : intern.status === 'acknowledged'
      ? 'Terms Acknowledged'
      : intern.status === 'sent'
      ? 'Sent'
      : intern.status === 'downloaded'
      ? 'PDF Downloaded'
      : 'Ready to send';
  const statusColor =
    intern.status === 'accepted'
      ? 'text-[#15803D] font-semibold'
      : intern.status === 'acknowledged'
      ? 'text-[#0369A1]'
      : intern.status === 'sent'
      ? 'text-[#15803D]'
      : intern.status === 'downloaded'
      ? 'text-[#1E3A8A]'
      : 'text-[#B45309]';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40 no-print"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={
          isMobileMode
            ? 'w-full h-[100dvh] bg-[#F8FAFC] flex flex-col overflow-hidden'
            : 'w-full max-w-4xl bg-[#F8FAFC] h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col'
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`bg-white border-b border-[#E2E8F0] ${isMobileMode ? 'px-4 py-3' : 'px-6 py-4'} flex items-start justify-between gap-3 shrink-0`}
          style={isMobileMode ? { paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))' } : undefined}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] sm:text-[12px] text-[#64748B] mb-0.5">
              <span className="font-mono tabular-nums">{intern.offerRef}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${statusColor}`}>{statusLabel}</span>
              {!isBlocked && syncWarning && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#B45309]">Needs Reissue</span>
                </>
              )}
              {!isBlocked && !syncWarning && cloudConfirmed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#15803D] font-medium">Cloud Live</span>
                </>
              )}
              {!isMobileMode && intern.reissuedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Reissued {formatShortDateTime(intern.reissuedAt)}</span>
                </>
              )}
              {!isMobileMode && intern.sentAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Sent {formatShortDateTime(intern.sentAt)}</span>
                </>
              )}
            </div>
            <h2 className={`${isMobileMode ? 'text-[16.5px]' : 'text-[19px]'} font-bold text-[#0F172A] truncate`}>{intern.name}</h2>
            <div className="text-[12.5px] sm:text-[13px] text-[#475569] truncate">{intern.email}</div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-[#64748B] hover:text-[#0F172A] p-2 -mr-1 rounded-md hover:bg-[#F1F5F9] cursor-pointer shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Strip */}
        <div className={`bg-white border-b border-[#E2E8F0] ${isMobileMode ? 'px-3 py-2' : 'px-6 py-3'} flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0`}>
          <div className={`flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md ${isMobileMode ? 'grid grid-cols-3 w-full' : 'overflow-x-auto max-w-full'}`}>
            {(
              isMobileMode
                ? ([
                    ['preview', 'Letter'],
                    ['email', 'Email'],
                    ['customize', 'Edit'],
                  ] as const)
                : ([
                    ['preview', 'Offer Letter'],
                    ['email', 'Email Draft'],
                    ['customize', 'Edit Details'],
                  ] as const)
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === key
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {!isMobileMode && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onDownloadPdf(liveIntern)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Print offer letter"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              {!isBlocked && onReissue && (
                <button
                  type="button"
                  disabled={reissuing}
                  onClick={() => void handleReissueClick()}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                    syncWarning
                      ? 'text-[#92400E] bg-[#FFFBEB] border-[#FCD34D] hover:bg-[#FEF3C7]'
                      : 'text-[#0F172A] bg-white border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${reissuing ? 'animate-spin' : ''}`} />
                  {reissuing ? 'Reissuing…' : 'Reissue Offer'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleBlock(intern, !isBlocked)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isBlocked
                    ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0] hover:bg-[#DCFCE7]'
                    : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA] hover:bg-[#FEE2E2]'
                }`}
              >
                {isBlocked ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                {isBlocked ? 'Unblock User' : 'Block & Revoke'}
              </button>
              {!isDispatched && !isBlocked && (
                <button
                  type="button"
                  onClick={() => onMarkSent(intern)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#15803D] bg-white border border-[#BBF7D0] rounded-md hover:bg-[#F0FDF4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Sent
                </button>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden min-w-0 ${isMobileMode ? 'p-3 pb-6' : 'p-6'}`}>
          {!isBlocked && syncWarning && onReissue && (
            <div className="max-w-[794px] mx-auto mb-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px] sm:text-[13px] text-[#92400E]">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#B45309]" />
                <span>
                  <strong>Cloud sync needed:</strong> {syncWarning}
                </span>
              </div>
              <button
                type="button"
                disabled={reissuing}
                onClick={() => void handleReissueClick()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white bg-[#0F172A] rounded hover:bg-[#1E293B] cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${reissuing ? 'animate-spin' : ''}`} />
                {reissuing ? 'Reissuing…' : 'Reissue & Sync Now'}
              </button>
            </div>
          )}
          {isBlocked && (
            <div className="max-w-[794px] mx-auto mb-4 bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px] sm:text-[13px] text-[#991B1B]">
              <span>
                <strong>Access Blocked &amp; Offer Revoked.</strong> This user cannot view, download, acknowledge, or accept this offer letter.
              </span>
              <button
                type="button"
                onClick={() => onToggleBlock(intern, false)}
                className="px-3 py-1.5 text-[12px] font-medium text-[#15803D] bg-white border border-[#BBF7D0] rounded hover:bg-[#F0FDF4] cursor-pointer whitespace-nowrap"
              >
                Restore Access
              </button>
            </div>
          )}
          {(intern.learnerLastSeenAt ||
            intern.acknowledgedAt ||
            intern.acceptedAt ||
            intern.learnerNote) && (
            <div className="max-w-[794px] mx-auto mb-5 bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 grid sm:grid-cols-2 gap-3 text-[12.5px]">
              {intern.learnerLastSeenAt && (
                <div>
                  <div className="text-[#64748B]">Last Learner Portal Access</div>
                  <div className="font-medium text-[#0F172A]">
                    {formatShortDateTime(intern.learnerLastSeenAt)}
                    {intern.learnerViewCount ? ` · ${intern.learnerViewCount}× viewed` : ''}
                  </div>
                </div>
              )}
              {intern.acknowledgedAt && (
                <div>
                  <div className="text-[#64748B]">Terms Acknowledged</div>
                  <div className="font-medium text-[#0369A1]">
                    {formatShortDateTime(intern.acknowledgedAt)}
                  </div>
                </div>
              )}
              {intern.acceptedAt && (
                <div>
                  <div className="text-[#64748B]">Digital Acceptance Signature</div>
                  <div className="font-semibold text-[#15803D]">
                    {intern.acceptedSignature || intern.name} · {formatShortDateTime(intern.acceptedAt)}
                  </div>
                </div>
              )}
              {intern.learnerNote && (
                <div className="sm:col-span-2">
                  <div className="text-[#64748B]">Learner Note / Preference</div>
                  <div className="text-[#1E293B] mt-0.5">{intern.learnerNote}</div>
                </div>
              )}
            </div>
          )}

          {tab === 'preview' && (
            <div className="max-w-[794px] mx-auto">
              <OfferLetterPreview offer={offer} />
            </div>
          )}

          {tab === 'email' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
                <h3 className="text-[14.5px] font-semibold text-[#0F172A] mb-1">
                  Send using your preferred email app
                </h3>
                <p className="text-[13px] text-[#64748B] leading-relaxed mb-4">
                  Download the PDF first, then launch a pre-filled email draft below and attach the downloaded letter.
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onDownloadPdf(liveIntern)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    1. Download PDF
                  </button>

                  <a
                    href={gmailHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onEmailAction(intern, 'gmail')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    2. Send via Gmail
                  </a>

                  <a
                    href={mailtoHref}
                    onClick={() => onEmailAction(intern, 'mailto')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Mail className="w-4 h-4" />
                    Open Mail App
                  </a>
                </div>
                <div className="text-[11.5px] font-mono text-[#64748B] mt-3 break-all">
                  Attach: {pdfFilename}
                </div>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
                <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-medium text-[#64748B]">From</div>
                    <div className="text-[13.5px] font-mono text-[#0F172A] truncate">{ADMIN_EMAIL}</div>
                  </div>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-medium text-[#64748B]">To</div>
                    <div className="text-[13.5px] font-mono text-[#0F172A] truncate">{offer.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(offer.email, 'email')}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'email' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'email' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-medium text-[#64748B]">Subject</div>
                    <div className="text-[13.5px] text-[#0F172A] font-medium">{offer.emailSubject}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(offer.emailSubject, 'subject')}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'subject' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'subject' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="px-5 py-4">
                  <div className="flex items-center justify-between gap-4 mb-2">
                    <div className="text-[11.5px] font-medium text-[#64748B]">Email Body</div>
                    <button
                      type="button"
                      onClick={() => handleCopy(offer.emailBody, 'body')}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#475569] hover:text-[#0F172A] px-2.5 py-1.5 rounded hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'body' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'body' ? 'Copied Body' : 'Copy Body'}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-[13.5px] leading-relaxed text-[#1E293B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-4">
                    {offer.emailBody}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {tab === 'customize' && (
            <form onSubmit={handleSave} className={`max-w-2xl mx-auto bg-white border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'p-4' : 'p-6'} space-y-4 sm:space-y-5`}>
              <div>
                <h3 className="text-[15px] font-semibold text-[#0F172A]">
                  Per-intern details &amp; optional overrides
                </h3>
                <p className="text-[13px] text-[#64748B] mt-0.5">
                  Leave any optional field blank to inherit your global template defaults automatically.
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 text-[12.5px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
                >
                  {formError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full px-3 py-2 text-[16px] sm:text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full px-3 py-2 text-[16px] sm:text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Role Override</label>
                  <input
                    type="text"
                    value={roleOverride}
                    onChange={(e) => setRoleOverride(e.target.value)}
                    placeholder={template.defaultRole}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Department Override</label>
                  <input
                    type="text"
                    value={departmentOverride}
                    onChange={(e) => setDepartmentOverride(e.target.value)}
                    placeholder={template.defaultDepartment}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Stipend Override</label>
                  <input
                    type="text"
                    value={stipendOverride}
                    onChange={(e) => setStipendOverride(e.target.value)}
                    placeholder={template.defaultStipend}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Start Date Override</label>
                  <input
                    type="date"
                    value={startDateOverride}
                    onChange={(e) => setStartDateOverride(e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Duration Override</label>
                  <input
                    type="text"
                    value={durationOverride}
                    onChange={(e) => setDurationOverride(e.target.value)}
                    placeholder={template.defaultDuration}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {DURATION_PRESETS.slice(0, 3).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDurationOverride(preset)}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded border cursor-pointer ${
                          durationOverride === preset
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Work Mode Override</label>
                  <input
                    type="text"
                    value={workModeOverride}
                    onChange={(e) => setWorkModeOverride(e.target.value)}
                    placeholder={template.defaultWorkMode}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Location Override</label>
                <input
                  type="text"
                  value={locationOverride}
                  onChange={(e) => setLocationOverride(e.target.value)}
                  placeholder={template.defaultLocation}
                  className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Personal Note (appears on letter)</label>
                <textarea
                  rows={3}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional personalized note for this intern only…"
                  className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15 resize-y"
                />
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onRequestDelete(intern)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#B91C1C] hover:text-[#991B1B] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove intern
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  {isMobileMode && !isBlocked && onReissue && (
                    <button
                      type="button"
                      disabled={reissuing}
                      onClick={() => void handleReissueClick()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded-md cursor-pointer disabled:opacity-60"
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${reissuing ? 'animate-spin' : ''}`} />
                      {reissuing ? 'Reissuing…' : 'Reissue Offer'}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Sticky bottom primary action bar on Mobile */}
        {isMobileMode && (
          <div
            className="bg-white border-t border-[#E2E8F0] px-3 py-2.5 flex items-center gap-2 shrink-0 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
            style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom, 0px))' }}
          >
            <button
              type="button"
              onClick={() => onDownloadPdf(liveIntern)}
              className="flex-1 h-11 inline-flex items-center justify-center gap-1.5 px-3 text-[13.5px] font-semibold text-white bg-[#0F172A] rounded-md cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </button>
            {!isDispatched && !isBlocked ? (
              <button
                type="button"
                onClick={() => onMarkSent(intern)}
                className="flex-1 h-11 inline-flex items-center justify-center gap-1.5 px-3 text-[13.5px] font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark Sent
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onToggleBlock(intern, !isBlocked)}
                className={`h-11 px-3.5 inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold rounded-md border cursor-pointer shrink-0 ${
                  isBlocked
                    ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
                    : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
                }`}
              >
                {isBlocked ? <Unlock className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                {isBlocked ? 'Unblock' : 'Block'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Hidden print-only mount for window.print() */}
      <div className="hidden print:block print-only-sheet">
        <OfferLetterPreview offer={offer} />
      </div>
    </div>
  );
};
