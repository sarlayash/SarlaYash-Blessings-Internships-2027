import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Unlock,
  UserPlus,
  UserX,
} from 'lucide-react';
import { EMAIL_REGEX, formatShortDateTime } from '../lib/defaults';
import { ADMIN_EMAIL } from '../lib/firebase';
import { useDeviceMode } from '../lib/deviceMode';
import { AppNotification, BlockedUserRecord, InternRecord } from '../types';

interface SecurityViewProps {
  blockedUsers: BlockedUserRecord[];
  interns: InternRecord[];
  notifications: AppNotification[];
  rulesCopied: boolean;
  unsyncedReasons?: Record<string, string>;
  onBlockEmail: (email: string, name?: string, reason?: string) => Promise<void>;
  onUnblockEmail: (email: string) => Promise<void>;
  onAddToList?: (name: string, email: string) => Promise<boolean | void>;
  onOpenIntern?: (email: string) => void;
  onReissueIntern?: (email: string) => Promise<void>;
  onCopyRules: () => void;
}

export const SecurityView: React.FC<SecurityViewProps> = ({
  blockedUsers,
  interns,
  notifications,
  rulesCopied,
  unsyncedReasons = {},
  onBlockEmail,
  onUnblockEmail,
  onAddToList,
  onOpenIntern,
  onReissueIntern,
  onCopyRules,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [reissuingEmail, setReissuingEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [addingEmail, setAddingEmail] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [addingBusy, setAddingBusy] = useState(false);

  const blockedSet = useMemo(
    () => new Set(blockedUsers.map((b) => b.email.trim().toLowerCase())),
    [blockedUsers]
  );

  const revokedCount = useMemo(
    () => interns.filter((i) => i.revoked).length,
    [interns]
  );

  // Deduplicate recent learner sign-ins & interactions by email so admin can spot & block fake users instantly
  const recentActors = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        name: string;
        lastAt: number;
        lastEvent: string;
        eventCount: number;
        hasOffer: boolean;
        offerRef?: string;
      }
    >();
    const internsByEmail = new Map(
      interns.map((i) => [i.email.trim().toLowerCase(), i])
    );

    notifications.forEach((n) => {
      const actorEmail = (n.actorEmail || '').trim().toLowerCase();
      if (!actorEmail || actorEmail === ADMIN_EMAIL) return;
      const linkedIntern = internsByEmail.get(actorEmail);
      const existing = map.get(actorEmail);
      if (!existing) {
        map.set(actorEmail, {
          email: actorEmail,
          name: linkedIntern?.name || n.actorName || actorEmail,
          lastAt: n.createdAt || 0,
          lastEvent: n.title,
          eventCount: 1,
          hasOffer: Boolean(linkedIntern),
          offerRef: linkedIntern?.offerRef || n.offerRef,
        });
      } else {
        existing.eventCount += 1;
        if ((n.createdAt || 0) > existing.lastAt) {
          existing.lastAt = n.createdAt || 0;
          existing.lastEvent = n.title;
          if (!linkedIntern?.name) {
            existing.name = n.actorName || existing.name;
          }
        }
        if (linkedIntern) {
          existing.hasOffer = true;
          existing.name = linkedIntern.name || existing.name;
          existing.offerRef = linkedIntern.offerRef || existing.offerRef;
        } else if (n.offerRef && !existing.offerRef) {
          existing.offerRef = n.offerRef;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => b.lastAt - a.lastAt);
  }, [notifications, interns]);

  const handleManualBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Enter a valid email address to block.');
      return;
    }
    if (cleanEmail === ADMIN_EMAIL) {
      setFormError('You cannot block the administrator email address.');
      return;
    }
    if (blockedSet.has(cleanEmail)) {
      setFormError('This email address is already blocked.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onBlockEmail(cleanEmail, name.trim() || undefined, reason.trim() || undefined);
      setEmail('');
      setName('');
      setReason('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBlock = async (targetEmail: string, targetName?: string, blockReason?: string) => {
    setBusyEmail(targetEmail);
    try {
      if (blockedSet.has(targetEmail)) {
        await onUnblockEmail(targetEmail);
      } else {
        await onBlockEmail(targetEmail, targetName, blockReason);
      }
    } finally {
      setBusyEmail(null);
    }
  };

  const handleReissueClick = async (targetEmail: string) => {
    if (!onReissueIntern) return;
    setReissuingEmail(targetEmail);
    try {
      await onReissueIntern(targetEmail);
    } finally {
      setReissuingEmail(null);
    }
  };

  const openInlineAdd = (actorEmail: string, actorName: string) => {
    setAddingEmail(actorEmail);
    setDraftName(actorName === actorEmail ? '' : actorName);
    setAddError(null);
  };

  const cancelInlineAdd = () => {
    setAddingEmail(null);
    setDraftName('');
    setAddError(null);
  };

  const submitInlineAdd = async (actorEmail: string) => {
    if (!onAddToList) return;
    const cleanName = draftName.trim();
    if (!cleanName) {
      setAddError('Enter the intern’s full name before adding.');
      return;
    }
    setAddError(null);
    setAddingBusy(true);
    try {
      const ok = await onAddToList(cleanName, actorEmail);
      if (ok !== false) {
        cancelInlineAdd();
      }
    } finally {
      setAddingBusy(false);
    }
  };

  return (
    <div className={isMobileMode ? 'space-y-4' : 'space-y-6'}>
      {/* KPI summary strip */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
        <div className={isMobileMode ? 'px-4 py-3' : 'px-5 py-4'}>
          <div className="text-[11.5px] sm:text-[12.5px] text-[#64748B]">Blocked users</div>
          <div className={`${isMobileMode ? 'text-[22px]' : 'text-[26px]'} font-bold text-[#991B1B] tabular-nums mt-0.5 leading-tight font-display`}>
            {blockedUsers.length}
          </div>
        </div>
        <div className={isMobileMode ? 'px-4 py-3' : 'px-5 py-4'}>
          <div className="text-[11.5px] sm:text-[12.5px] text-[#64748B]">Revoked offers</div>
          <div className={`${isMobileMode ? 'text-[22px]' : 'text-[26px]'} font-bold text-[#B45309] tabular-nums mt-0.5 leading-tight font-display`}>
            {revokedCount}
          </div>
        </div>
        <div className={isMobileMode ? 'px-4 py-3' : 'px-5 py-4'}>
          <div className="text-[11.5px] sm:text-[12.5px] text-[#64748B]">Issued interns</div>
          <div className={`${isMobileMode ? 'text-[22px]' : 'text-[26px]'} font-bold text-[#0F172A] tabular-nums mt-0.5 leading-tight font-display`}>
            {interns.length}
          </div>
        </div>
        <div className={isMobileMode ? 'px-4 py-3' : 'px-5 py-4'}>
          <div className="text-[11.5px] sm:text-[12.5px] text-[#64748B]">Tracked sign-ins</div>
          <div className={`${isMobileMode ? 'text-[22px]' : 'text-[26px]'} font-bold text-[#1E3A8A] tabular-nums mt-0.5 leading-tight font-display`}>
            {recentActors.length}
          </div>
        </div>
      </section>

      {/* Manual Block Form */}
      <section className={`bg-white border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'p-4 space-y-3' : 'p-5 space-y-4'}`}>
        <div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            Block a user or fake email
          </h2>
          <p className="text-[12.5px] text-[#64748B] mt-0.5">
            Blocked accounts immediately lose access to view offers, download PDFs, accept terms, or send alerts — even if they already signed in earlier.
          </p>
        </div>

        <form onSubmit={handleManualBlock} className="grid md:grid-cols-[1.2fr_1fr_1.3fr_auto] gap-3 items-start">
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="suspicious-user@gmail.com"
            aria-label="Email address to block"
            className="w-full h-[40px] px-3.5 text-[13.5px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#991B1B] focus:outline-none focus:ring-2 focus:ring-[#991B1B]/15"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name (optional)"
            aria-label="Name of user to block"
            className="w-full h-[40px] px-3.5 text-[13.5px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#991B1B] focus:outline-none focus:ring-2 focus:ring-[#991B1B]/15"
          />
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (e.g. Fake profile / spam)"
            aria-label="Reason for blocking"
            className="w-full h-[40px] px-3.5 text-[13.5px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#991B1B] focus:outline-none focus:ring-2 focus:ring-[#991B1B]/15"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-[40px] px-4 inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-white bg-[#991B1B] rounded-md hover:bg-[#7F1D1D] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Ban className="w-4 h-4" />
            {submitting ? 'Blocking…' : 'Block User'}
          </button>
        </form>

        {formError && (
          <p className="text-[12.5px] text-[#B91C1C]" role="alert">
            {formError}
          </p>
        )}
      </section>

      {/* Blocked Users List */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <h2 className="text-[14.5px] font-semibold text-[#0F172A]">
            Blocked Accounts ({blockedUsers.length})
          </h2>
        </div>

        {blockedUsers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ShieldCheck className="w-8 h-8 text-[#15803D] mx-auto mb-2" />
            <div className="text-[14.5px] font-semibold text-[#0F172A]">No blocked accounts</div>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-md mx-auto">
              Only verified Google users with an issued offer can view or download a letter. Use the form above or click Block on any alert or intern row.
            </p>
          </div>
        ) : isMobileMode ? (
          <ul className="divide-y divide-[#E2E8F0]">
            {blockedUsers.map((entry) => (
              <li key={entry.email} className="p-4 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-semibold text-[#0F172A] break-words">
                      {entry.name || entry.email}
                    </div>
                    <div className="text-[12px] font-mono text-[#64748B] break-all">
                      {entry.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyEmail === entry.email}
                    onClick={() => handleToggleBlock(entry.email)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    Unblock
                  </button>
                </div>
                <p className="text-[12.5px] text-[#475569]">
                  {entry.reason || 'Blocked by administrator'}
                </p>
                <div className="text-[11px] text-[#94A3B8] tabular-nums">
                  Blocked {formatShortDateTime(entry.blockedAt)}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-medium text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-3">Account</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Blocked</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {blockedUsers.map((entry) => (
                  <tr key={entry.email} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 pl-5 pr-3">
                      <div className="font-medium text-[#0F172A]">
                        {entry.name || entry.email}
                      </div>
                      <div className="text-[12px] font-mono text-[#64748B]">{entry.email}</div>
                    </td>
                    <td className="py-3 px-3 text-[#475569]">
                      {entry.reason || 'Blocked by administrator'}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                      {formatShortDateTime(entry.blockedAt)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyEmail === entry.email}
                        onClick={() => handleToggleBlock(entry.email)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded hover:bg-[#DCFCE7] cursor-pointer disabled:opacity-50"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Unblock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Sign-Ins & Learner Activity (quick triage for fake accounts) */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0]">
          <h2 className="text-[14.5px] font-semibold text-[#0F172A]">
            Recent Learner Sign-Ins &amp; Access ({recentActors.length})
          </h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            Review new Google sign-ins, edit names and add approved users to your list to issue offer letters, or block uninvited accounts in one click.
          </p>
        </div>

        {recentActors.length === 0 ? (
          <div className="px-6 py-10 text-center text-[13px] text-[#64748B]">
            No learner sign-ins recorded yet.
          </div>
        ) : isMobileMode ? (
          <ul className="divide-y divide-[#E2E8F0]">
            {recentActors.map((actor) => {
              const isBlocked = blockedSet.has(actor.email);
              const isAdding = addingEmail === actor.email;
              return (
                <li key={actor.email} className="p-4 space-y-2.5 bg-white">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold text-[#0F172A] break-words">
                        {actor.name}
                      </div>
                      <div className="text-[12px] font-mono text-[#64748B] break-all">
                        {actor.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyEmail === actor.email}
                      onClick={() =>
                        handleToggleBlock(
                          actor.email,
                          actor.name,
                          actor.hasOffer ? 'Revoked by administrator' : 'Uninvited or fake sign-up'
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium rounded-md border cursor-pointer disabled:opacity-50 shrink-0 ${
                        isBlocked
                          ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
                          : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
                      }`}
                    >
                      {isBlocked ? <Unlock className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                      {isBlocked ? 'Unblock' : 'Block'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]">
                    {isBlocked ? (
                      <span className="font-semibold text-[#991B1B]">Blocked</span>
                    ) : actor.hasOffer ? (
                      <span className="font-medium text-[#15803D]">
                        Issued{actor.offerRef ? ` · ${actor.offerRef}` : ''}
                      </span>
                    ) : (
                      <span className="font-medium text-[#B45309]">New sign-up (Not in list)</span>
                    )}
                    <span className="text-[#94A3B8]">·</span>
                    <span className="text-[#475569]">{actor.lastEvent}</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] tabular-nums">
                    Last seen {formatShortDateTime(actor.lastAt)} ({actor.eventCount} events)
                  </div>

                  {!isBlocked && actor.hasOffer && (
                    <div className="flex flex-wrap items-center gap-2">
                      {onOpenIntern && (
                        <button
                          type="button"
                          onClick={() => onOpenIntern(actor.email)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          View / Edit
                        </button>
                      )}
                      {onReissueIntern && (
                        <button
                          type="button"
                          disabled={reissuingEmail === actor.email}
                          onClick={() => void handleReissueClick(actor.email)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium rounded-md border cursor-pointer disabled:opacity-50 ${
                            unsyncedReasons[actor.email]
                              ? 'text-[#92400E] bg-[#FFFBEB] border-[#FCD34D]'
                              : 'text-[#334155] bg-white border-[#CBD5E1]'
                          }`}
                        >
                          <RotateCcw className={`w-3.5 h-3.5 ${reissuingEmail === actor.email ? 'animate-spin' : ''}`} />
                          {unsyncedReasons[actor.email] ? 'Reissue (Sync)' : 'Reissue'}
                        </button>
                      )}
                    </div>
                  )}

                  {!isBlocked && !actor.hasOffer && onAddToList && (
                    isAdding ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submitInlineAdd(actor.email);
                        }}
                        className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-md space-y-2.5"
                      >
                        <div>
                          <label className="block text-[11.5px] font-medium text-[#334155] mb-1">
                            Full Name for Offer Letter
                          </label>
                          <input
                            type="text"
                            autoFocus
                            value={draftName}
                            onChange={(e) => {
                              setDraftName(e.target.value);
                              if (addError) setAddError(null);
                            }}
                            placeholder="Edit intern full name"
                            className="w-full h-[40px] px-3 text-[16px] bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                          />
                        </div>
                        {addError && (
                          <p className="text-[12px] text-[#B91C1C]" role="alert">
                            {addError}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={addingBusy}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 h-[38px] px-3 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer disabled:opacity-60"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {addingBusy ? 'Adding…' : 'Add & Issue'}
                          </button>
                          <button
                            type="button"
                            onClick={cancelInlineAdd}
                            className="h-[38px] px-3 text-[12.5px] font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-md cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openInlineAdd(actor.email, actor.name)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Add to List
                      </button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-medium text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-3">Account</th>
                  <th className="py-2.5 px-3">Offer Status</th>
                  <th className="py-2.5 px-3">Last Event</th>
                  <th className="py-2.5 px-3 text-right">Last Seen</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {recentActors.map((actor) => {
                  const isBlocked = blockedSet.has(actor.email);
                  const isAdding = addingEmail === actor.email;
                  return (
                    <React.Fragment key={actor.email}>
                      <tr className="hover:bg-[#F8FAFC]">
                        <td className="py-3 pl-5 pr-3">
                          <div className="font-medium text-[#0F172A]">{actor.name}</div>
                          <div className="text-[12px] font-mono text-[#64748B]">{actor.email}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isBlocked ? (
                            <span className="text-[12px] font-semibold text-[#991B1B]">Blocked</span>
                          ) : actor.hasOffer ? (
                            <span className="text-[12px] font-medium text-[#15803D]">
                              Issued{actor.offerRef ? ` · ${actor.offerRef}` : ''}
                            </span>
                          ) : (
                            <span className="text-[12px] font-medium text-[#B45309]">
                              New sign-up (Not in list)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[#475569] max-w-[240px] truncate">
                          {actor.lastEvent}
                          <span className="text-[#94A3B8] text-[11.5px] ml-1.5">
                            ({actor.eventCount})
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                          {formatShortDateTime(actor.lastAt)}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!isBlocked && actor.hasOffer && onOpenIntern && (
                              <button
                                type="button"
                                onClick={() => onOpenIntern(actor.email)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded hover:bg-[#DBEAFE] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                View / Edit
                              </button>
                            )}
                            {!isBlocked && actor.hasOffer && onReissueIntern && (
                              <button
                                type="button"
                                disabled={reissuingEmail === actor.email}
                                onClick={() => void handleReissueClick(actor.email)}
                                title={unsyncedReasons[actor.email] || 'Reissue offer letter to learner'}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded border cursor-pointer disabled:opacity-50 ${
                                  unsyncedReasons[actor.email]
                                    ? 'text-[#92400E] bg-[#FFFBEB] border-[#FCD34D] hover:bg-[#FEF3C7]'
                                    : 'text-[#334155] bg-white border-[#CBD5E1] hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <RotateCcw className={`w-3.5 h-3.5 ${reissuingEmail === actor.email ? 'animate-spin' : ''}`} />
                                Reissue
                              </button>
                            )}
                            {!isBlocked && !actor.hasOffer && onAddToList && (
                              <button
                                type="button"
                                onClick={() =>
                                  isAdding ? cancelInlineAdd() : openInlineAdd(actor.email, actor.name)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B] cursor-pointer"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                {isAdding ? 'Close' : 'Add to List'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyEmail === actor.email}
                              onClick={() =>
                                handleToggleBlock(
                                  actor.email,
                                  actor.name,
                                  actor.hasOffer
                                    ? 'Revoked by administrator'
                                    : 'Uninvited or fake sign-up'
                                )
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded border cursor-pointer disabled:opacity-50 ${
                                isBlocked
                                  ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0] hover:bg-[#DCFCE7]'
                                  : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA] hover:bg-[#FEE2E2]'
                              }`}
                            >
                              {isBlocked ? (
                                <>
                                  <Unlock className="w-3.5 h-3.5" />
                                  Unblock
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  Block
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isAdding && !isBlocked && !actor.hasOffer && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={5} className="px-5 py-3">
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void submitInlineAdd(actor.email);
                              }}
                              className="flex flex-wrap items-center gap-3"
                            >
                              <div className="flex-1 min-w-[220px]">
                                <label className="sr-only">Full name for {actor.email}</label>
                                <input
                                  type="text"
                                  autoFocus
                                  value={draftName}
                                  onChange={(e) => {
                                    setDraftName(e.target.value);
                                    if (addError) setAddError(null);
                                  }}
                                  placeholder="Edit full name before issuing offer letter"
                                  className="w-full h-[36px] px-3 text-[13px] bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                                />
                              </div>
                              <span className="text-[12px] font-mono text-[#64748B]">
                                {actor.email}
                              </span>
                              <button
                                type="submit"
                                disabled={addingBusy}
                                className="inline-flex items-center gap-1.5 h-[36px] px-3.5 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer disabled:opacity-60"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                {addingBusy ? 'Adding…' : 'Add & Issue'}
                              </button>
                              <button
                                type="button"
                                onClick={cancelInlineAdd}
                                className="h-[36px] px-3 text-[12.5px] font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] cursor-pointer"
                              >
                                Cancel
                              </button>
                              {addError && (
                                <p className="w-full text-[12px] text-[#B91C1C]" role="alert">
                                  {addError}
                                </p>
                              )}
                            </form>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Active Safeguards & Firestore Rules Action (Laptop / Desktop only) */}
      {!isMobileMode && (
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#0F172A]">
              Active Protection Checklist
            </h2>
            <p className="text-[12.5px] text-[#64748B] mt-0.5">
              Publish the updated Firestore rules in Firebase Console so blocking is enforced directly at the database level.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCopyRules}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B] cursor-pointer"
            >
              {rulesCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {rulesCopied ? 'Rules Copied' : 'Copy Firestore Rules'}
            </button>
            <a
              href="https://console.firebase.google.com/project/sarlayash-mission-day-2/firestore/databases/-default-/rules"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F8FAFC]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Firebase Rules
            </a>
          </div>
        </div>

        <ul className="grid sm:grid-cols-2 gap-2.5 text-[12.5px] text-[#334155]">
          {[
            'Google-verified email required before accessing OfferDesk',
            'Learners can only view their own issued offer — never list others',
            'Blocked emails cannot read offers, download PDFs, or send alerts',
            'Revoked offers are immediately locked in both app and database',
            'Question submissions are rate-limited to prevent inbox spam',
            'Public QR verification masks emails so full addresses stay private',
            'Admin controls are locked exclusively to kapilnarula27july@gmail.com',
            'Accepted offers cannot be downgraded or altered by learners',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
      )}
    </div>
  );
};
