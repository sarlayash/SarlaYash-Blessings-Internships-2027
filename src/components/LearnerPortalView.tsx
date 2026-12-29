import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Ban,
  Bell,
  CheckCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  ACKNOWLEDGMENT_CRITERIA,
  ADMIN_NOTIFICATION_EMAILS,
  buildAdminNotifyGmailHref,
  buildAdminNotifyMailtoHref,
  formatShortDateTime,
  OFFICIAL_WHATSAPP_GROUP_URL,
  PROGRAM_FAQS,
  resolveOfferForIntern,
} from '../lib/defaults';
import { DeviceModeToggle, useDeviceMode } from '../lib/deviceMode';
import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from '../lib/brand';
import {
  AppNotification,
  BlockedUserRecord,
  BulletinRecord,
  SharedOfferRecord,
} from '../types';
import { BulletinCard } from './BulletinCard';
import { OfferLetterPreview } from './OfferLetterPreview';
import { PWAInstallButton } from './PWAInstallButton';

interface LearnerPortalViewProps {
  user: User;
  offer: SharedOfferRecord | null;
  blockedRecord: BlockedUserRecord | null;
  notifications: AppNotification[];
  bulletins: BulletinRecord[];
  readBulletinIds: Set<string>;
  loading: boolean;
  onSignOut: () => void;
  onDownloadPdf: (offer: SharedOfferRecord) => Promise<void>;
  onAcknowledge: (offer: SharedOfferRecord, criteria: string[]) => Promise<void>;
  onAccept: (offer: SharedOfferRecord, signature: string, note: string) => Promise<void>;
  onSendQuestion: (message: string, offer: SharedOfferRecord | null) => Promise<boolean>;
  onMarkNotifRead: (notifId: string) => void;
  onMarkAllNotifsRead: () => void;
  onMarkBulletinRead: (bulletinId: string) => void;
  onMarkAllBulletinsRead: () => void;
  onRefreshOffer?: () => Promise<void>;
  onOpenIntroVideo: () => void;
}

type LearnerTab = 'offer' | 'bulletin' | 'accept' | 'ask' | 'notifications';

export const LearnerPortalView: React.FC<LearnerPortalViewProps> = ({
  user,
  offer,
  blockedRecord,
  notifications,
  bulletins,
  readBulletinIds,
  loading,
  onSignOut,
  onDownloadPdf,
  onAcknowledge,
  onAccept,
  onSendQuestion,
  onMarkNotifRead,
  onMarkAllNotifsRead,
  onMarkBulletinRead,
  onMarkAllBulletinsRead,
  onRefreshOffer,
  onOpenIntroVideo,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [tab, setTab] = useState<LearnerTab>('offer');
  const [checkedCriteria, setCheckedCriteria] = useState<Set<number>>(new Set());
  const [signature, setSignature] = useState(user.displayName || '');
  const [acceptNote, setAcceptNote] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshingOffer, setRefreshingOffer] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  const handleRefreshClick = async () => {
    if (!onRefreshOffer || refreshingOffer) return;
    setRefreshingOffer(true);
    try {
      await onRefreshOffer();
    } finally {
      setRefreshingOffer(false);
    }
  };

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const unreadBulletinsCount = useMemo(
    () => bulletins.filter((b) => !readBulletinIds.has(b.id)).length,
    [bulletins, readBulletinIds]
  );

  // Merge active Bulletin Board announcements directly into the Notifications inbox
  const combinedNotifications = useMemo<Array<AppNotification & { bulletinId?: string }>>(() => {
    const asNotifs: Array<AppNotification & { bulletinId?: string }> = bulletins.map((b) => ({
      id: `bulletin_${b.id}`,
      bulletinId: b.id,
      recipientEmail: (user.email || '').toLowerCase(),
      recipientRole: 'learner',
      actorEmail: b.createdBy,
      actorName: 'SarlaYash Admin',
      type: 'bulletin',
      title: b.title,
      message: b.message,
      read: readBulletinIds.has(b.id),
      createdAt: b.createdAt,
    }));
    const merged: Array<AppNotification & { bulletinId?: string }> = [...notifications, ...asNotifs];
    return merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [notifications, bulletins, readBulletinIds, user.email]);

  const unreadCount = useMemo(
    () => combinedNotifications.filter((n) => !n.read).length,
    [combinedNotifications]
  );

  const featuredBulletin = useMemo(() => {
    const pinnedUnread = bulletins.find((b) => b.pinned && !readBulletinIds.has(b.id));
    if (pinnedUnread) return pinnedUnread;
    return bulletins.find((b) => b.pinned) || null;
  }, [bulletins, readBulletinIds]);

  const resolvedOffer = useMemo(
    () => (offer ? resolveOfferForIntern(offer.templateSnapshot, offer) : null),
    [offer]
  );

  const allCriteriaChecked = checkedCriteria.size === ACKNOWLEDGMENT_CRITERIA.length;

  const toggleCriterion = (idx: number) => {
    setCheckedCriteria((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleAcknowledgeClick = async () => {
    if (!offer || !allCriteriaChecked || busy) return;
    setBusy(true);
    try {
      await onAcknowledge(offer, [...ACKNOWLEDGMENT_CRITERIA]);
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offer || !signature.trim() || busy) return;
    if (!offer.acknowledgedAt && !allCriteriaChecked) return;
    setBusy(true);
    try {
      if (!offer.acknowledgedAt) {
        await onAcknowledge(offer, [...ACKNOWLEDGMENT_CRITERIA]);
      }
      await onAccept(offer, signature.trim(), acceptNote.trim());
      setAcceptNote('');
    } finally {
      setBusy(false);
    }
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = questionText.trim().slice(0, 600);
    if (!cleaned || busy || cooldownSec > 0) return;
    setBusy(true);
    try {
      const sent = await onSendQuestion(cleaned, offer);
      if (sent) {
        setQuestionText('');
        setCooldownSec(60);
      }
    } finally {
      setBusy(false);
    }
  };

  // Hard lockout view: zero offer preview, zero downloads, zero notifications, zero alert submission
  if (blockedRecord || offer?.revoked) {
    const reason =
      blockedRecord?.reason ||
      offer?.revokedReason ||
      'Access to this portal has been restricted by the administrator.';
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={APP_LOGO_URL}
              alt="SarlaYash OfferDesk logo"
              className="w-7 h-7 rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70"
            />
            <span className="text-[16px] font-bold tracking-tight text-[#0F172A] font-display">
              OfferDesk
            </span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </header>
        <section className="w-full bg-[#08080A] border-b-[3px] border-[#CAA040]">
          <div className="max-w-[1180px] mx-auto">
            <img
              src={OFFICIAL_BANNER_URL}
              alt="SarlaYash Learning Solutions LLP"
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover"
              style={{ aspectRatio: '1247 / 333' }}
            />
          </div>
        </section>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white border border-[#FECACA] rounded-lg max-w-md w-full p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FEF2F2] text-[#991B1B] flex items-center justify-center mx-auto">
              <Ban className="w-6 h-6" />
            </div>
            <h1 className="text-[20px] font-bold text-[#0F172A]">Access Restricted</h1>
            <p className="text-[13.5px] text-[#475569] leading-relaxed">
              The account <strong className="font-mono text-[#0F172A]">{user.email}</strong> cannot access or download offer letters on OfferDesk.
            </p>
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3 text-[12.5px] text-[#991B1B]">
              {reason}
            </div>
            <p className="text-[12px] text-[#64748B]">
              If you believe this is a mistake, contact{' '}
              <a href="mailto:namaste@sarlayash.com" className="text-[#1E3A8A] underline">
                namaste@sarlayash.com
              </a>
              .
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full h-[40px] inline-flex items-center justify-center gap-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </main>
      </div>
    );
  }

  const notifyEmailSubject = offer
    ? `Intern Update — ${offer.name} (${offer.offerRef})`
    : `Learner Inquiry — ${user.displayName || user.email}`;
  const notifyEmailBody = offer
    ? `Hello SarlaYash Team,\n\nI am writing regarding my offer letter (${offer.offerRef}) for ${offer.name} (${user.email}).\n\n${questionText || 'I have accessed the OfferDesk Learner Portal.'}\n\nThank you,\n${user.displayName || offer.name}`
    : `Hello SarlaYash Team,\n\nI signed in with ${user.email} to check my SarlaYash Blessings Internships 2027 offer letter.\n\n${questionText || 'Name:\nPreferred duration (30/60/90 days):\nDomain / Role:'}\n`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Header */}
      <header
        className={`${
          isMobileMode ? 'h-14 px-3' : 'h-16 px-4 lg:px-10'
        } bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-2 sticky top-0 z-20 no-print`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={APP_LOGO_URL}
            alt="SarlaYash OfferDesk logo"
            className={`${isMobileMode ? 'w-7 h-7' : 'w-8 h-8'} rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70`}
          />
          <span
            className={`${
              isMobileMode ? 'text-[15px]' : 'text-[16px]'
            } font-bold tracking-tight text-[#0F172A] font-display whitespace-nowrap`}
          >
            OfferDesk
          </span>
          {!isMobileMode && (
            <>
              <span className="text-[#CBD5E1]" aria-hidden="true">|</span>
              <span className="text-[13px] font-medium text-[#475569] truncate">
                Learner Portal
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <DeviceModeToggle compact={isMobileMode} />
          <button
            type="button"
            onClick={onOpenIntroVideo}
            className={`inline-flex items-center gap-1.5 ${
              isMobileMode ? 'p-2' : 'px-3 py-2'
            } text-[12.5px] font-medium text-[#7F1D1D] bg-[#FEF2F2] border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] cursor-pointer whitespace-nowrap`}
            aria-label="Watch intro video"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {!isMobileMode && <span>Intro Video</span>}
          </button>
          {!isMobileMode && (
            <div className="hidden md:block">
              <PWAInstallButton variant="header" />
            </div>
          )}
          {!isMobileMode && (
            <button
              type="button"
              onClick={() => setTab('notifications')}
              className="relative inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>Alerts</span>
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#7F1D1D] text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className={`inline-flex items-center gap-1.5 ${
              isMobileMode ? 'p-2' : 'px-3 py-2'
            } text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer`}
            aria-label="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            {!isMobileMode && <span>Sign out</span>}
          </button>
        </div>
      </header>

      {/* Official SarlaYash stage banner */}
      <section className="w-full bg-[#08080A] border-b-[3px] border-[#CAA040] no-print">
        <div className={isMobileMode ? 'max-w-[560px] mx-auto' : 'max-w-[1180px] mx-auto'}>
          <img
            src={OFFICIAL_BANNER_URL}
            alt="SarlaYash Learning Solutions LLP"
            referrerPolicy="no-referrer"
            className="w-full h-auto block object-cover"
            style={{ aspectRatio: '1247 / 333' }}
          />
        </div>
      </section>

      <main
        className={`flex-1 w-full mx-auto space-y-5 ${
          isMobileMode ? 'max-w-[560px] px-3 py-4 pb-24' : 'max-w-[1180px] px-4 lg:px-10 py-6 space-y-6'
        }`}
      >
        {/* Signed-in learner bar */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Learner'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full border border-[#E2E8F0] object-cover shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#0F172A] text-white flex items-center justify-center text-[14px] font-semibold shrink-0">
                {(user.displayName || user.email || 'L').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-[15px] font-bold text-[#0F172A] truncate">
                {user.displayName || 'Learner'}
              </div>
              <div className="text-[12.5px] font-mono text-[#64748B] truncate">
                {user.email}
              </div>
            </div>
          </div>

          {offer && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[12px] text-[#475569]">{offer.offerRef}</span>
              <span
                className={`text-[12.5px] font-semibold ${
                  offer.status === 'accepted'
                    ? 'text-[#15803D]'
                    : offer.status === 'acknowledged'
                    ? 'text-[#1E3A8A]'
                    : 'text-[#B45309]'
                }`}
              >
                {offer.status === 'accepted'
                  ? 'Offer Accepted'
                  : offer.status === 'acknowledged'
                  ? 'Terms Acknowledged'
                  : 'Pending Your Review'}
              </span>
            </div>
          )}
        </div>

        {/* Pinned Bulletin Highlight */}
        {featuredBulletin && tab !== 'bulletin' && (
          <BulletinCard
            bulletin={featuredBulletin}
            unread={!readBulletinIds.has(featuredBulletin.id)}
            onMarkRead={() => onMarkBulletinRead(featuredBulletin.id)}
            compact
          />
        )}

        {/* Desktop Navigation tabs (Mobile uses fixed bottom app bar) */}
        {!isMobileMode && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-3 no-print">
          {(
            [
              ['offer', 'My Offer Letter', <FileText key="f" className="w-4 h-4" />],
              [
                'bulletin',
                `Bulletin Board${unreadBulletinsCount > 0 ? ` (${unreadBulletinsCount})` : ''}`,
                <Megaphone key="mb" className="w-4 h-4" />,
              ],
              ['accept', 'Acknowledge & Accept', <UserCheck key="u" className="w-4 h-4" />],
              ['ask', 'Questions / Updates', <MessageSquare key="m" className="w-4 h-4" />],
              [
                'notifications',
                `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
                <Bell key="b" className="w-4 h-4" />,
              ],
            ] as Array<[LearnerTab, string, React.ReactNode]>
          ).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                tab === key
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
        )}

        {/* Bulletin Board Tab (visible even if no offer issued yet) */}
        {tab === 'bulletin' ? (
          <div className="space-y-4 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-[#0F172A]">
                  Official Bulletin Board
                </h2>
                <p className="text-[13px] text-[#64748B]">
                  Important cohort announcements and updates from SarlaYash Learning Solutions LLP.
                </p>
              </div>
              {unreadBulletinsCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllBulletinsRead}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#15803D] bg-white border border-[#BBF7D0] rounded-md hover:bg-[#F0FDF4] cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark All Read
                </button>
              )}
            </div>

            {bulletins.length === 0 ? (
              <div className="bg-white border border-[#E2E8F0] rounded-lg px-6 py-16 text-center space-y-2">
                <Megaphone className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <div className="text-[15px] font-semibold text-[#0F172A]">
                  No announcements yet
                </div>
                <p className="text-[13px] text-[#64748B]">
                  Important updates from the administrator will appear here and in your Notifications tab.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {bulletins.map((b) => (
                  <BulletinCard
                    key={b.id}
                    bulletin={b}
                    unread={!readBulletinIds.has(b.id)}
                    onMarkRead={() => onMarkBulletinRead(b.id)}
                  />
                ))}
              </div>
            )}
          </div>
        ) : loading ? (
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 space-y-4">
            <div className="h-6 bg-[#F1F5F9] rounded w-1/3 animate-pulse" />
            <div className="h-48 bg-[#F1F5F9] rounded animate-pulse" />
          </div>
        ) : !offer && tab !== 'notifications' && tab !== 'ask' ? (
          /* No Offer Yet State */
          <div className="space-y-6">
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-8 text-center space-y-4">
              <ShieldCheck className="w-10 h-10 text-[#475569] mx-auto" />
              <h2 className="text-[19px] font-bold text-[#0F172A]">
                No offer letter issued for {user.email} yet
              </h2>
              <p className="text-[14px] text-[#475569] max-w-xl mx-auto leading-relaxed">
                For privacy, learners can only view, download, and acknowledge an offer letter issued to their exact verified Google email. We have logged your sign-in notification for the administrator ({ADMIN_NOTIFICATION_EMAILS.join(' & ')}).
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <a
                  href={`mailto:namaste@sarlayash.com?subject=${encodeURIComponent(
                    'Application — SarlaYash Blessings Internships 2027'
                  )}&body=${encodeURIComponent(
                    `Name: ${user.displayName || ''}\nGoogle Email: ${user.email || ''}\nPreferred Duration (30 / 60 / 90 days):\nDomain / Role:`
                  )}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-medium text-white bg-[#7F1D1D] rounded-md hover:bg-[#991B1B]"
                >
                  <Mail className="w-4 h-4" />
                  Apply at namaste@sarlayash.com
                </a>
                <button
                  type="button"
                  onClick={() => setTab('ask')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  Message Admin
                </button>
                {onRefreshOffer && (
                  <button
                    type="button"
                    disabled={refreshingOffer}
                    onClick={() => void handleRefreshClick()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshingOffer ? 'animate-spin' : ''}`} />
                    {refreshingOffer ? 'Checking…' : 'Check Again'}
                  </button>
                )}
              </div>
            </section>

            {/* Quick FAQ Reference */}
            <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
              <h3 className="text-[15px] font-bold text-[#0F172A]">
                Before You Join — Key Programme FAQs
              </h3>
              <div className="divide-y divide-[#E2E8F0]">
                {PROGRAM_FAQS.map((faq) => (
                  <div key={faq.question} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="text-[13.5px] font-semibold text-[#0F172A]">{faq.question}</div>
                    <p className="text-[13px] text-[#475569] mt-1 leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <>
            {/* Tab: My Offer Letter */}
            {tab === 'offer' && offer && resolvedOffer && (
              <div className="space-y-4">
                <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-[14px] font-semibold text-[#0F172A]">
                      {resolvedOffer.role}
                    </div>
                    <div className="text-[12.5px] text-[#64748B]">
                      {resolvedOffer.startDateFormatted} · {resolvedOffer.duration} · {resolvedOffer.workMode}
                    </div>
                  </div>
                  <div className={isMobileMode ? 'grid grid-cols-1 gap-2 w-full' : 'flex flex-wrap items-center gap-2'}>
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(offer)}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 ${
                        isMobileMode ? 'h-11 text-[13.5px]' : 'py-2 text-[13px]'
                      } font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer`}
                    >
                      <Download className="w-4 h-4" />
                      Download Offer PDF
                    </button>
                    {offer.status !== 'accepted' && (
                      <button
                        type="button"
                        onClick={() => setTab('accept')}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 ${
                          isMobileMode ? 'h-11 text-[13.5px]' : 'py-2 text-[13px]'
                        } font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] cursor-pointer`}
                      >
                        <UserCheck className="w-4 h-4" />
                        Acknowledge &amp; Accept
                      </button>
                    )}
                    <a
                      href={OFFICIAL_WHATSAPP_GROUP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center justify-center gap-1.5 px-4 ${
                        isMobileMode ? 'h-11 text-[13.5px]' : 'py-2 text-[13px]'
                      } font-medium text-[#14532D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md hover:bg-[#DCFCE7] transition-colors whitespace-nowrap`}
                    >
                      <MessageSquare className="w-4 h-4" />
                      Join WhatsApp Group
                    </a>
                  </div>
                </div>

                {offer.status === 'accepted' && (
                  <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-4 sm:px-5 py-3.5 flex items-start gap-2.5 text-[13px] text-[#14532D]">
                    <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                    <span>
                      You formally accepted this offer as <strong>{offer.acceptedSignature || offer.name}</strong> on{' '}
                      {formatShortDateTime(offer.acceptedAt)}.
                    </span>
                  </div>
                )}

                <div className={isMobileMode ? 'bg-transparent' : 'bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg p-4 lg:p-7 overflow-x-auto'}>
                  <OfferLetterPreview offer={resolvedOffer} />
                </div>
              </div>
            )}

            {/* Tab: Acknowledge & Accept */}
            {tab === 'accept' && offer && (
              <div className="max-w-3xl space-y-5">
                {offer.status === 'accepted' ? (
                  <section className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg p-6 space-y-2">
                    <div className="flex items-center gap-2.5 text-[#14532D]">
                      <CheckCircle2 className="w-6 h-6 text-[#15803D]" />
                      <h2 className="text-[18px] font-bold">Offer Letter Accepted</h2>
                    </div>
                    <p className="text-[13.5px] text-[#166534] leading-relaxed">
                      Signed digitally as <strong>{offer.acceptedSignature || offer.name}</strong> ({offer.email}) on{' '}
                      <strong>{formatShortDateTime(offer.acceptedAt)}</strong> for reference{' '}
                      <span className="font-mono">{offer.offerRef}</span>. The administrator has been notified.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onDownloadPdf(offer)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        Download QR-Verified PDF
                      </button>
                      <a
                        href={OFFICIAL_WHATSAPP_GROUP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] transition-colors"
                      >
                        <MessageSquare className="w-4 h-4" />
                        Join WhatsApp Cohort Group
                      </a>
                    </div>
                  </section>
                ) : (
                  <form
                    onSubmit={handleAcceptSubmit}
                    className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5"
                  >
                    <div>
                      <h2 className="text-[17px] font-bold text-[#0F172A]">
                        Acknowledge Programme Terms &amp; Accept Offer
                      </h2>
                      <p className="text-[13px] text-[#64748B] mt-1">
                        Every confirmation is timestamped and shared with the administrator ({ADMIN_NOTIFICATION_EMAILS.join(' & ')}).
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {ACKNOWLEDGMENT_CRITERIA.map((text, idx) => (
                        <label
                          key={idx}
                          className="flex items-start gap-3 p-3.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white cursor-pointer transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={offer.acknowledgedAt ? true : checkedCriteria.has(idx)}
                            disabled={Boolean(offer.acknowledgedAt)}
                            onChange={() => toggleCriterion(idx)}
                            className="mt-0.5 rounded border-[#CBD5E1] accent-[#0F172A] cursor-pointer shrink-0"
                          />
                          <span className="text-[13px] text-[#1E293B] leading-relaxed">
                            {text}
                          </span>
                        </label>
                      ))}
                    </div>

                    {offer.acknowledgedAt ? (
                      <div className="text-[12.5px] font-medium text-[#1E3A8A] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Terms acknowledged on {formatShortDateTime(offer.acknowledgedAt)}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!allCriteriaChecked || busy}
                        onClick={handleAcknowledgeClick}
                        className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md hover:bg-[#DBEAFE] disabled:opacity-50 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        Acknowledge Terms Only
                      </button>
                    )}

                    <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
                      <div>
                        <label
                          htmlFor="accept-signature"
                          className="block text-[12.5px] font-semibold text-[#334155] mb-1"
                        >
                          Digital Signature (type your full name)
                        </label>
                        <input
                          id="accept-signature"
                          type="text"
                          required
                          value={signature}
                          onChange={(e) => setSignature(e.target.value)}
                          placeholder={offer.name}
                          className="w-full h-[40px] px-3.5 text-[14px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="accept-note"
                          className="block text-[12.5px] font-medium text-[#334155] mb-1"
                        >
                          Preferred duration / domain note (optional)
                        </label>
                        <textarea
                          id="accept-note"
                          rows={2}
                          value={acceptNote}
                          onChange={(e) => setAcceptNote(e.target.value)}
                          placeholder="e.g., 60 Days · Web Development / AI & Generative AI"
                          className="w-full px-3.5 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15 resize-y"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          disabled={
                            busy || !signature.trim() || (!offer.acknowledgedAt && !allCriteriaChecked)
                          }
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {busy ? 'Submitting…' : 'Acknowledge & Accept Offer'}
                        </button>
                        <a
                          href={buildAdminNotifyGmailHref(
                            `Offer Accepted — ${offer.name} (${offer.offerRef})`,
                            `Hello Kapil & SarlaYash Team,\n\nI have reviewed, acknowledged, and accepted my offer letter (${offer.offerRef}) for SarlaYash Blessings Internships 2027.\n\nSigned by: ${signature || offer.name}\nEmail: ${user.email}\nNote: ${acceptNote || '—'}`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1E3A8A] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Also email confirmation to admin
                        </a>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Tab: Questions / Updates */}
            {tab === 'ask' && (
              <div className="max-w-2xl space-y-5">
                <form
                  onSubmit={handleQuestionSubmit}
                  className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4"
                >
                  <div>
                    <h2 className="text-[16px] font-bold text-[#0F172A]">
                      Ask a question or notify the admin
                    </h2>
                    <p className="text-[13px] text-[#64748B] mt-0.5">
                      We respect thoughtful questions before you join. Sending creates an instant in-app alert for the administrator.
                    </p>
                  </div>
                  <div>
                    <textarea
                      rows={4}
                      required
                      maxLength={600}
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      placeholder="Ask about the ₹250 weekly deposit refund criteria, project domains, schedule (1 hr daily / 20 working days per month), or report a detail correction…"
                      className="w-full px-3.5 py-2.5 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15 resize-y"
                    />
                    <div className="text-[11px] text-[#64748B] text-right mt-1 tabular-nums">
                      {questionText.length} / 600
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={busy || !questionText.trim() || cooldownSec > 0}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {busy
                        ? 'Sending…'
                        : cooldownSec > 0
                        ? `Wait ${cooldownSec}s`
                        : 'Send In-App Alert'}
                    </button>
                    <a
                      href={buildAdminNotifyGmailHref(notifyEmailSubject, notifyEmailBody)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-[#1E3A8A] bg-white border border-[#BFDBFE] rounded-md hover:bg-[#EFF6FF]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Email via Gmail
                    </a>
                    <a
                      href={buildAdminNotifyMailtoHref(notifyEmailSubject, notifyEmailBody)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC]"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Mail App
                    </a>
                  </div>
                </form>

                <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3">
                  <h3 className="text-[14.5px] font-bold text-[#0F172A]">
                    Frequently Asked Questions
                  </h3>
                  <div className="divide-y divide-[#E2E8F0]">
                    {PROGRAM_FAQS.map((faq) => (
                      <div key={faq.question} className="py-3 first:pt-0 last:pb-0">
                        <div className="text-[13px] font-semibold text-[#0F172A]">{faq.question}</div>
                        <p className="text-[12.5px] text-[#475569] mt-1 leading-relaxed">{faq.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Learner Notifications (personal alerts + live Bulletin Board announcements) */}
            {tab === 'notifications' && (
              <div className="max-w-3xl bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
                  <span className="text-[14px] font-semibold text-[#0F172A]">
                    Your Notifications ({combinedNotifications.length})
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onMarkAllNotifsRead();
                        onMarkAllBulletinsRead();
                      }}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#15803D] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark All Read
                    </button>
                  )}
                </div>

                {combinedNotifications.length === 0 ? (
                  <div className="px-6 py-14 text-center text-[13px] text-[#64748B]">
                    No notifications yet. Offer updates and Bulletin Board announcements will appear here.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#F1F5F9]">
                    {combinedNotifications.map((n) => (
                      <li
                        key={n.id}
                        className={`px-5 py-4 flex items-start justify-between gap-4 ${
                          !n.read ? 'bg-[#F8FAFC]' : 'bg-white'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {!n.read && (
                              <span className="w-2 h-2 rounded-full bg-[#7F1D1D] shrink-0" />
                            )}
                            {n.type === 'bulletin' && (
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
                                Bulletin
                              </span>
                            )}
                            <span className="text-[13.5px] font-semibold text-[#0F172A]">
                              {n.title}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#475569] leading-relaxed whitespace-pre-line">
                            {n.message}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#64748B]">
                            <span>{formatShortDateTime(n.createdAt)}</span>
                            {n.bulletinId && (
                              <button
                                type="button"
                                onClick={() => setTab('bulletin')}
                                className="text-[#1E3A8A] font-medium hover:underline cursor-pointer"
                              >
                                View on Bulletin Board
                              </button>
                            )}
                          </div>
                        </div>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() =>
                              n.bulletinId ? onMarkBulletinRead(n.bulletinId) : onMarkNotifRead(n.id)
                            }
                            className="px-2.5 py-1 text-[11.5px] font-medium text-[#334155] border border-[#CBD5E1] rounded hover:bg-[#F1F5F9] cursor-pointer shrink-0"
                          >
                            Read
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {!isMobileMode && (
        <footer className="border-t border-[#E2E8F0] bg-white px-5 py-4 text-center text-[12px] text-[#64748B] no-print">
          SarlaYash Learning Solutions LLP · Legacy of Values. Future of Learning. · Powered By Kapil ·{' '}
          <a href="mailto:namaste@sarlayash.com" className="hover:text-[#0F172A]">
            namaste@sarlayash.com
          </a>
        </footer>
      )}

      {/* Native Mobile App Bottom Tab Bar for Learners */}
      {isMobileMode && (
        <nav
          aria-label="Learner mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-5 max-w-[560px] mx-auto shadow-[0_-4px_16px_rgba(15,23,42,0.06)] no-print"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          {(
            [
              ['offer', 'Offer', <FileText key="f" className="w-4 h-4" />, 0],
              ['bulletin', 'Board', <Megaphone key="b" className="w-4 h-4" />, unreadBulletinsCount],
              ['accept', 'Accept', <UserCheck key="u" className="w-4 h-4" />, 0],
              ['ask', 'Ask', <MessageSquare key="m" className="w-4 h-4" />, 0],
              ['notifications', 'Alerts', <Bell key="n" className="w-4 h-4" />, unreadCount],
            ] as Array<[LearnerTab, string, React.ReactNode, number]>
          ).map(([key, label, icon, badge]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`h-[60px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                  active ? 'text-[#0F172A]' : 'text-[#64748B]'
                }`}
              >
                <span className="relative">
                  {icon}
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#7F1D1D] text-white text-[9.5px] font-mono tabular-nums flex items-center justify-center">
                      {badge > 99 ? '99' : badge}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
