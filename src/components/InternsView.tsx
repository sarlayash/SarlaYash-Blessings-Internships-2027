import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  Mail,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Unlock,
  Upload,
  FileSpreadsheet,
} from 'lucide-react';
import {
  EMAIL_REGEX,
  exportInternsCsv,
  formatShortDateTime,
  resolveOfferForIntern,
  triggerFileDownload,
} from '../lib/defaults';
import { useDeviceMode } from '../lib/deviceMode';
import { InternRecord, InternStatus, OfferTemplate } from '../types';

interface InternsViewProps {
  interns: InternRecord[];
  template: OfferTemplate;
  loading: boolean;
  blockedEmails: Set<string>;
  unsyncedReasons?: Record<string, string>;
  reissuingOffers?: boolean;
  onQuickAdd: (name: string, email: string) => Promise<boolean | void>;
  onOpenBulkModal: () => void;
  onSelectIntern: (intern: InternRecord) => void;
  onDownloadPdf: (intern: InternRecord) => Promise<void>;
  onDownloadZip: (interns: InternRecord[]) => Promise<void>;
  onMarkSentBatch: (interns: InternRecord[]) => Promise<void>;
  onReissueOffers?: (interns: InternRecord[]) => Promise<void>;
  onDeleteBatch: (interns: InternRecord[]) => void;
  onStartDispatch: () => void;
  onSendIntern: (intern: InternRecord) => void;
  onSendSelected: (interns: InternRecord[]) => void;
  onToggleBlockIntern: (intern: InternRecord, block: boolean) => void;
}

type StatusFilter = 'all' | InternStatus;

export const InternsView: React.FC<InternsViewProps> = ({
  interns,
  template,
  loading,
  blockedEmails,
  unsyncedReasons = {},
  reissuingOffers = false,
  onQuickAdd,
  onOpenBulkModal,
  onSelectIntern,
  onDownloadPdf,
  onDownloadZip,
  onMarkSentBatch,
  onReissueOffers,
  onDeleteBatch,
  onStartDispatch,
  onSendIntern,
  onSendSelected,
  onToggleBlockIntern,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zipping, setZipping] = useState(false);
  const [reissuingId, setReissuingId] = useState<string | null>(null);

  const unsyncedInterns = useMemo(
    () =>
      interns.filter((i) => {
        const emailLower = i.email.trim().toLowerCase();
        return Boolean(unsyncedReasons[emailLower]) && !i.revoked && !blockedEmails.has(emailLower);
      }),
    [interns, unsyncedReasons, blockedEmails]
  );

  const handleReissueSingle = async (intern: InternRecord) => {
    if (!onReissueOffers) return;
    setReissuingId(intern.id);
    try {
      await onReissueOffers([intern]);
    } finally {
      setReissuingId(null);
    }
  };

  const counts = useMemo(() => {
    const ready = interns.filter((i) => i.status === 'ready').length;
    const downloaded = interns.filter((i) => i.status === 'downloaded').length;
    const sent = interns.filter((i) => i.status === 'sent').length;
    const acknowledged = interns.filter((i) => i.status === 'acknowledged').length;
    const accepted = interns.filter((i) => i.status === 'accepted').length;
    const dispatched = sent + acknowledged + accepted;
    return { total: interns.length, ready, downloaded, sent, acknowledged, accepted, dispatched };
  }, [interns]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interns.filter((intern) => {
      if (filter !== 'all' && intern.status !== filter) return false;
      if (!q) return true;
      return (
        intern.name.toLowerCase().includes(q) ||
        intern.email.toLowerCase().includes(q) ||
        intern.offerRef.toLowerCase().includes(q)
      );
    });
  }, [interns, search, filter]);

  const selectedInterns = useMemo(
    () => interns.filter((i) => selectedIds.has(i.id)),
    [interns, selectedIds]
  );

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((item) => selectedIds.has(item.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filtered.forEach((item) => next.delete(item.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filtered.forEach((item) => next.add(item.id));
        return next;
      });
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setFormError('Enter the intern’s full name.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (interns.some((i) => i.email.toLowerCase() === cleanEmail)) {
      setFormError('An intern with this email address is already in your list.');
      return;
    }

    setFormError(null);
    setAdding(true);
    try {
      const added = await onQuickAdd(cleanName, cleanEmail);
      if (added !== false) {
        setName('');
        setEmail('');
      }
    } finally {
      setAdding(false);
    }
  };

  const handleDownloadZipClick = async (list: InternRecord[]) => {
    if (list.length === 0) return;
    setZipping(true);
    try {
      await onDownloadZip(list);
    } finally {
      setZipping(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportInternsCsv(filtered.length > 0 ? filtered : interns, template);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, 'internship_offers.csv');
  };

  return (
    <div className={isMobileMode ? 'space-y-4' : 'space-y-6'}>
      {/* KPI Summary Strip — compact 3-col bar on mobile, full 5-col strip on laptop */}
      {isMobileMode ? (
        <section className="bg-white border border-[#E2E8F0] rounded-lg grid grid-cols-3 divide-x divide-[#E2E8F0]">
          <div className="px-3 py-3 text-center">
            <div className="text-[11px] font-medium text-[#64748B]">Total</div>
            <div className="text-[20px] font-bold text-[#0F172A] tabular-nums leading-tight font-display">
              {counts.total}
            </div>
          </div>
          <div className="px-3 py-3 text-center">
            <div className="text-[11px] font-medium text-[#64748B]">Ready</div>
            <div className="text-[20px] font-bold text-[#B45309] tabular-nums leading-tight font-display">
              {counts.ready}
            </div>
          </div>
          <div className="px-3 py-3 text-center">
            <div className="text-[11px] font-medium text-[#64748B]">Accepted</div>
            <div className="text-[20px] font-bold text-[#15803D] tabular-nums leading-tight font-display">
              {counts.accepted}
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-[#E2E8F0] rounded-lg grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#64748B]">Total interns</div>
            <div className="text-[26px] font-bold text-[#0F172A] tabular-nums mt-0.5 leading-tight font-display">
              {counts.total}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#64748B]">Ready to send</div>
            <div className="text-[26px] font-bold text-[#B45309] tabular-nums mt-0.5 leading-tight font-display">
              {counts.ready}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#64748B]">PDF downloaded</div>
            <div className="text-[26px] font-bold text-[#1E3A8A] tabular-nums mt-0.5 leading-tight font-display">
              {counts.downloaded}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-[12.5px] text-[#64748B]">Sent / Ack.</div>
            <div className="text-[26px] font-bold text-[#0369A1] tabular-nums mt-0.5 leading-tight font-display">
              {counts.sent + counts.acknowledged}
            </div>
          </div>
          <div className="px-5 py-4 col-span-2 lg:col-span-1">
            <div className="text-[12.5px] text-[#64748B]">Accepted</div>
            <div className="text-[26px] font-bold text-[#15803D] tabular-nums mt-0.5 leading-tight font-display">
              {counts.accepted}
            </div>
          </div>
        </section>
      )}

      {/* Ultra-simple Quick Add Bar (Name & Email ONLY) */}
      <section className={`bg-white border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'p-4' : 'p-5'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Add an intern
            </h2>
            <p className="text-[12px] sm:text-[12.5px] text-[#64748B]">
              {isMobileMode
                ? 'Just name and email — offer defaults apply automatically.'
                : `Only name and email are required — role (${template.defaultRole}), dates, and letterhead apply automatically.`}
            </p>
          </div>
          {!isMobileMode && (
            <button
              type="button"
              onClick={onOpenBulkModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Bulk Paste / CSV
            </button>
          )}
        </div>

        <form onSubmit={handleQuickAddSubmit} className={isMobileMode ? 'space-y-2.5' : 'grid sm:grid-cols-[1fr_1.2fr_auto] gap-3 items-start'}>
          <div>
            <label htmlFor="quick-name" className="sr-only">Full name</label>
            <input
              id="quick-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Intern full name"
              className={`w-full ${isMobileMode ? 'h-11 text-[16px]' : 'h-[40px] text-[13.5px]'} px-3.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15`}
            />
          </div>
          <div>
            <label htmlFor="quick-email" className="sr-only">Email address</label>
            <input
              id="quick-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="intern@example.com"
              className={`w-full ${isMobileMode ? 'h-11 text-[16px]' : 'h-[40px] text-[13.5px]'} px-3.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15`}
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className={`${isMobileMode ? 'w-full h-11 text-[14px]' : 'h-[40px] px-5 text-[13.5px]'} inline-flex items-center justify-center gap-1.5 font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60`}
          >
            <Plus className="w-4 h-4" />
            {adding ? 'Adding…' : 'Add Intern'}
          </button>
        </form>

        {formError && (
          <p className="mt-2.5 text-[12.5px] text-[#B91C1C]" role="alert">
            {formError}
          </p>
        )}
      </section>

      {/* Cloud Sync / Reissue Banner when any active intern is missing from Cloud offers */}
      {unsyncedInterns.length > 0 && onReissueOffers && (
        <section
          role="alert"
          className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px] sm:text-[13px] text-[#92400E]"
        >
          <div className="flex items-start gap-2.5 flex-1 min-w-0">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#B45309]" />
            <div className="space-y-0.5 min-w-0">
              <p className="font-semibold text-[#78350F]">
                {unsyncedInterns.length} offer letter{unsyncedInterns.length === 1 ? '' : 's'} not synced to Cloud learner access
              </p>
              <p className="text-[12px] text-[#92400E]/90 leading-relaxed">
                Learners listed as Needs Reissue will see &ldquo;No offer letter issued yet&rdquo; when signing in with Google. Reissuing preserves all offer references, downloads, and acceptances.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={reissuingOffers}
            onClick={() => void onReissueOffers(unsyncedInterns)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-semibold text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${reissuingOffers ? 'animate-spin' : ''}`} />
            {reissuingOffers
              ? 'Syncing…'
              : `Sync & Reissue All (${unsyncedInterns.length})`}
          </button>
        </section>
      )}

      {/* Toolbar + Data Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {/* Filter & Search bar */}
        {isMobileMode ? (
          <div className="p-3.5 border-b border-[#E2E8F0] space-y-2.5">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, ref…"
                className="h-10 pl-9 pr-3 w-full text-[16px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  ['all', `All (${counts.total})`],
                  ['ready', `Ready (${counts.ready})`],
                  ['sent', `Sent (${counts.sent})`],
                  ['accepted', `Accepted (${counts.accepted})`],
                ] as Array<[StatusFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer border ${
                    filter === key
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
                {(
                  [
                    ['all', `All (${counts.total})`],
                    ['ready', `Ready (${counts.ready})`],
                    ['downloaded', `Downloaded (${counts.downloaded})`],
                    ['sent', `Sent (${counts.sent})`],
                    ['acknowledged', `Ack. (${counts.acknowledged})`],
                    ['accepted', `Accepted (${counts.accepted})`],
                  ] as Array<[StatusFilter, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`px-3 py-1.5 text-[12px] font-medium rounded transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === key
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, ref…"
                  className="h-[34px] pl-8 pr-3 w-[220px] text-[12.5px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {interns.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    disabled={zipping}
                    onClick={() =>
                      handleDownloadZipClick(
                        selectedInterns.length > 0 ? selectedInterns : filtered
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <FileArchive className="w-3.5 h-3.5" />
                    {zipping
                      ? 'Preparing ZIP…'
                      : selectedInterns.length > 0
                      ? `Download ZIP (${selectedInterns.length})`
                      : 'Download All ZIP'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Contextual bulk action bar when rows are selected (desktop/laptop only) */}
        {!isMobileMode && selectedInterns.length > 0 && (
          <div className="px-5 py-2.5 bg-[#EFF6FF] border-b border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
            <span className="font-medium text-[#1E3A8A] tabular-nums">
              {selectedInterns.length} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSendSelected(selectedInterns)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Preview &amp; Send ({selectedInterns.length})
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onMarkSentBatch(selectedInterns);
                  setSelectedIds(new Set());
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[#15803D] bg-white border border-[#BBF7D0] rounded hover:bg-[#F0FDF4] cursor-pointer whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Sent
              </button>
              {onReissueOffers && (
                <button
                  type="button"
                  disabled={reissuingOffers}
                  onClick={async () => {
                    await onReissueOffers(selectedInterns);
                    setSelectedIds(new Set());
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[#92400E] bg-white border border-[#FCD34D] rounded hover:bg-[#FFFBEB] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reissue Selected
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteBatch(selectedInterns)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[#B91C1C] bg-white border border-[#FECACA] rounded hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2.5 py-1.5 text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Loading skeleton */}
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-11 bg-[#F1F5F9] rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 sm:py-16 text-center">
            <h3 className="text-[15.5px] font-semibold text-[#0F172A]">
              {interns.length === 0
                ? 'No interns added yet'
                : 'No interns match your filter'}
            </h3>
            <p className="text-[13px] sm:text-[13.5px] text-[#64748B] mt-1.5 max-w-md mx-auto">
              {interns.length === 0
                ? isMobileMode
                  ? 'Add an intern using their name and email above. Bulk CSV paste is available on Laptop / Desktop.'
                  : 'Add your first intern using their name and email above, or paste a whole batch from a spreadsheet.'
                : 'Try clearing your search or switching to the All tab to view every record.'}
            </p>
            {interns.length === 0 && !isMobileMode && (
              <button
                type="button"
                onClick={onOpenBulkModal}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Paste a List of Interns
              </button>
            )}
          </div>
        ) : isMobileMode ? (
          <ul className="divide-y divide-[#E2E8F0]">
            {filtered.map((intern) => {
              const resolved = resolveOfferForIntern(template, intern);
              const emailLower = intern.email.trim().toLowerCase();
              const isBlocked = Boolean(intern.revoked) || blockedEmails.has(emailLower);
              const syncReason = !isBlocked ? unsyncedReasons[emailLower] : undefined;
              const statusText = isBlocked
                ? 'Blocked'
                : intern.status === 'accepted'
                ? 'Accepted'
                : intern.status === 'acknowledged'
                ? 'Acknowledged'
                : intern.status === 'sent'
                ? 'Sent'
                : intern.status === 'downloaded'
                ? 'Downloaded'
                : 'Ready';
              const statusClass = isBlocked
                ? 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
                : intern.status === 'accepted'
                ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
                : intern.status === 'acknowledged'
                ? 'text-[#0369A1] bg-[#F0F9FF] border-[#BAE6FD]'
                : intern.status === 'sent'
                ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
                : intern.status === 'downloaded'
                ? 'text-[#1E3A8A] bg-[#EFF6FF] border-[#BFDBFE]'
                : 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]';

              return (
                <li key={intern.id} className="p-3.5 space-y-2.5 bg-white">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectIntern(intern)}
                        className="text-left text-[15px] font-semibold text-[#0F172A] leading-snug break-words cursor-pointer min-w-0"
                      >
                        {intern.name}
                      </button>
                      <span className={`px-2 py-0.5 text-[11px] font-semibold border rounded shrink-0 ${statusClass}`}>
                        {statusText}
                      </span>
                    </div>
                    <div className="text-[12px] font-mono text-[#64748B] break-all">
                      {intern.email}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#64748B]">
                      <span className="font-mono text-[#475569]">{intern.offerRef}</span>
                      <span>·</span>
                      <span className="truncate max-w-full">{resolved.role}</span>
                      {intern.reissuedAt && (
                        <>
                          <span>·</span>
                          <span className="text-[#475569]">Reissued</span>
                        </>
                      )}
                    </div>
                    {syncReason && (
                      <div className="text-[11.5px] font-medium text-[#B45309] flex items-center gap-1 pt-0.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>Needs Reissue</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectIntern(intern)}
                      className="h-10 inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(intern)}
                      className="h-10 inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendIntern(intern)}
                      className="h-10 inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-white bg-[#0F172A] rounded-md cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#94A3B8] tabular-nums">
                      Updated{' '}
                      {formatShortDateTime(
                        intern.acceptedAt ||
                          intern.acknowledgedAt ||
                          intern.learnerLastSeenAt ||
                          intern.sentAt ||
                          intern.downloadedAt ||
                          intern.updatedAt
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!isBlocked && onReissueOffers && (
                        <button
                          type="button"
                          disabled={reissuingId === intern.id || reissuingOffers}
                          onClick={() => void handleReissueSingle(intern)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium rounded border cursor-pointer disabled:opacity-50 ${
                            syncReason
                              ? 'text-[#92400E] bg-[#FFFBEB] border-[#FCD34D]'
                              : 'text-[#334155] bg-white border-[#CBD5E1]'
                          }`}
                        >
                          <RotateCcw className={`w-3 h-3 ${reissuingId === intern.id ? 'animate-spin' : ''}`} />
                          Reissue
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleBlockIntern(intern, !isBlocked)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium rounded border cursor-pointer ${
                          isBlocked
                            ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
                            : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
                        }`}
                      >
                        {isBlocked ? <Unlock className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                        {isBlocked ? 'Unblock' : 'Block'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBatch([intern])}
                        className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                        aria-label={`Delete ${intern.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-medium text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      aria-label="Select all visible interns"
                      className="rounded border-[#CBD5E1] accent-[#0F172A] cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3">Intern</th>
                  <th className="py-2.5 px-3">Reference</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Updated</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                {filtered.map((intern) => {
                  const resolved = resolveOfferForIntern(template, intern);
                  const emailLower = intern.email.trim().toLowerCase();
                  const isBlocked = Boolean(intern.revoked) || blockedEmails.has(emailLower);
                  const syncReason = !isBlocked ? unsyncedReasons[emailLower] : undefined;
                  const statusText = isBlocked
                    ? 'Blocked'
                    : intern.status === 'accepted'
                    ? 'Accepted'
                    : intern.status === 'acknowledged'
                    ? 'Acknowledged'
                    : intern.status === 'sent'
                    ? 'Sent'
                    : intern.status === 'downloaded'
                    ? 'Downloaded'
                    : 'Ready';
                  const statusClass = isBlocked
                    ? 'text-[#991B1B] font-semibold'
                    : intern.status === 'accepted'
                    ? 'text-[#15803D] font-semibold'
                    : intern.status === 'acknowledged'
                    ? 'text-[#0369A1]'
                    : intern.status === 'sent'
                    ? 'text-[#15803D]'
                    : intern.status === 'downloaded'
                    ? 'text-[#1E3A8A]'
                    : 'text-[#B45309]';

                  return (
                    <tr
                      key={intern.id}
                      className="hover:bg-[#F8FAFC] transition-colors group"
                    >
                      <td className="py-3 pl-5 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(intern.id)}
                          onChange={() => toggleOne(intern.id)}
                          aria-label={`Select ${intern.name}`}
                          className="rounded border-[#CBD5E1] accent-[#0F172A] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3 min-w-[200px]">
                        <button
                          type="button"
                          onClick={() => onSelectIntern(intern)}
                          className="text-left group-hover:underline font-medium text-[#0F172A] cursor-pointer block truncate max-w-[260px]"
                        >
                          {intern.name}
                        </button>
                        <div className="text-[12px] text-[#64748B] truncate max-w-[260px]">
                          {intern.email}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#475569] tabular-nums whitespace-nowrap">
                        {intern.offerRef}
                      </td>
                      <td className="py-3 px-3 text-[#334155] truncate max-w-[200px]">
                        {resolved.role}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`font-medium text-[12.5px] ${statusClass}`}>
                          {statusText}
                        </span>
                        {intern.downloadCount > 0 && (
                          <span className="text-[11.5px] text-[#94A3B8] ml-1.5 tabular-nums">
                            · {intern.downloadCount}× PDF
                          </span>
                        )}
                        {intern.reissuedAt && (
                          <span className="text-[11px] text-[#64748B] ml-1.5">
                            · Reissued
                          </span>
                        )}
                        {syncReason && (
                          <div className="text-[11px] font-medium text-[#B45309] flex items-center gap-1 mt-0.5" title={syncReason}>
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>Needs Reissue</span>
                          </div>
                        )}
                        {intern.acceptedSignature && intern.status === 'accepted' && (
                          <div className="text-[11px] text-[#15803D] truncate max-w-[160px]">
                            Signed: {intern.acceptedSignature}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatShortDateTime(
                          intern.acceptedAt ||
                            intern.acknowledgedAt ||
                            intern.learnerLastSeenAt ||
                            intern.sentAt ||
                            intern.downloadedAt ||
                            intern.updatedAt
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectIntern(intern)}
                            className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 rounded transition-colors cursor-pointer"
                            title="Preview offer letter"
                            aria-label={`Preview ${intern.name}'s offer letter`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadPdf(intern)}
                            className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 rounded transition-colors cursor-pointer"
                            title="Download PDF"
                            aria-label={`Download PDF for ${intern.name}`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendIntern(intern)}
                            className="p-1.5 text-[#475569] hover:text-[#1E3A8A] hover:bg-[#DBEAFE]/60 rounded transition-colors cursor-pointer"
                            title="Preview email & send via Gmail"
                            aria-label={`Preview and send email to ${intern.name}`}
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          {!isBlocked && onReissueOffers && (
                            <button
                              type="button"
                              disabled={reissuingId === intern.id || reissuingOffers}
                              onClick={() => void handleReissueSingle(intern)}
                              className={`p-1.5 rounded transition-colors cursor-pointer disabled:opacity-50 ${
                                syncReason
                                  ? 'text-[#B45309] bg-[#FFFBEB] hover:bg-[#FEF3C7]'
                                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70'
                              }`}
                              title={syncReason ? `Reissue offer (${syncReason})` : 'Reissue offer letter to learner'}
                              aria-label={`Reissue offer letter for ${intern.name}`}
                            >
                              <RotateCcw className={`w-4 h-4 ${reissuingId === intern.id ? 'animate-spin' : ''}`} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleBlockIntern(intern, !isBlocked)}
                            className={`p-1.5 rounded transition-colors cursor-pointer ${
                              isBlocked
                                ? 'text-[#15803D] hover:bg-[#F0FDF4]'
                                : 'text-[#94A3B8] hover:text-[#991B1B] hover:bg-[#FEF2F2]'
                            }`}
                            title={isBlocked ? 'Unblock & restore access' : 'Block & revoke offer'}
                            aria-label={isBlocked ? `Unblock ${intern.name}` : `Block ${intern.name}`}
                          >
                            {isBlocked ? <Unlock className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteBatch([intern])}
                            className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
                            title="Delete intern"
                            aria-label={`Delete ${intern.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Helpful footer strip when unsent offers exist */}
        {counts.total > 0 && counts.dispatched < counts.total && (
          <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
            <span className="text-[#475569] tabular-nums">
              {counts.total - counts.dispatched} offer letter{counts.total - counts.dispatched === 1 ? '' : 's'} still pending send.
            </span>
            <button
              type="button"
              onClick={onStartDispatch}
              className="inline-flex items-center gap-1.5 font-medium text-[#1E3A8A] hover:text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Preview &amp; Send All ({counts.total - counts.dispatched})
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
