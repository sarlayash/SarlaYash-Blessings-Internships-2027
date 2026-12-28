import React, { useMemo, useState } from 'react';
import {
  Ban,
  Bell,
  CheckCheck,
  CheckCircle2,
  Download,
  Eye,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  Unlock,
  UserCheck,
} from 'lucide-react';
import {
  ADMIN_NOTIFICATION_EMAILS,
  buildAdminNotifyGmailHref,
  buildAdminNotifyMailtoHref,
  formatShortDateTime,
} from '../lib/defaults';
import { ADMIN_EMAIL } from '../lib/firebase';
import { AppNotification, NotificationType } from '../types';

interface NotificationsViewProps {
  notifications: AppNotification[];
  loading: boolean;
  blockedEmails: Set<string>;
  onMarkRead: (notifId: string) => void;
  onMarkAllRead: () => void;
  onBlockUser: (email: string, name?: string, reason?: string) => void;
  onUnblockUser: (email: string) => void;
  onOpenSecurity: () => void;
}

type FilterKey = 'all' | 'unread' | 'acceptances' | 'access' | 'questions';

const TYPE_META: Record<NotificationType, { label: string; icon: React.ReactNode; tone: string }> = {
  offer_accepted: {
    label: 'Accepted',
    icon: <CheckCircle2 className="w-4 h-4 text-[#15803D]" />,
    tone: 'text-[#15803D]',
  },
  offer_acknowledged: {
    label: 'Acknowledged',
    icon: <UserCheck className="w-4 h-4 text-[#1E3A8A]" />,
    tone: 'text-[#1E3A8A]',
  },
  offer_downloaded: {
    label: 'PDF Downloaded',
    icon: <Download className="w-4 h-4 text-[#0F172A]" />,
    tone: 'text-[#0F172A]',
  },
  offer_viewed: {
    label: 'Viewed',
    icon: <Eye className="w-4 h-4 text-[#475569]" />,
    tone: 'text-[#475569]',
  },
  learner_signin: {
    label: 'Signed In',
    icon: <Eye className="w-4 h-4 text-[#B45309]" />,
    tone: 'text-[#B45309]',
  },
  learner_question: {
    label: 'Question / Note',
    icon: <MessageSquare className="w-4 h-4 text-[#7F1D1D]" />,
    tone: 'text-[#7F1D1D]',
  },
  offer_issued: {
    label: 'Issued',
    icon: <Bell className="w-4 h-4 text-[#0F172A]" />,
    tone: 'text-[#0F172A]',
  },
  offer_updated: {
    label: 'Updated',
    icon: <Bell className="w-4 h-4 text-[#475569]" />,
    tone: 'text-[#475569]',
  },
  offer_sent: {
    label: 'Sent',
    icon: <Send className="w-4 h-4 text-[#15803D]" />,
    tone: 'text-[#15803D]',
  },
  bulletin: {
    label: 'Bulletin',
    icon: <Bell className="w-4 h-4 text-[#CAA040]" />,
    tone: 'text-[#92400E]',
  },
};

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  loading,
  blockedEmails,
  onMarkRead,
  onMarkAllRead,
  onBlockUser,
  onUnblockUser,
  onOpenSecurity,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread') return !n.read;
      if (filter === 'acceptances') {
        return n.type === 'offer_accepted' || n.type === 'offer_acknowledged';
      }
      if (filter === 'access') {
        return (
          n.type === 'offer_viewed' ||
          n.type === 'offer_downloaded' ||
          n.type === 'learner_signin'
        );
      }
      if (filter === 'questions') return n.type === 'learner_question';
      return true;
    });
  }, [notifications, filter]);

  const emailDigest = useMemo(() => {
    const items = (unreadCount > 0 ? notifications.filter((n) => !n.read) : notifications).slice(0, 15);
    const subject = `SarlaYash OfferDesk Alert Summary (${items.length} event${items.length === 1 ? '' : 's'})`;
    const body = [
      'SarlaYash Blessings Internships 2027 — Learner Activity Notifications',
      '',
      ...items.map(
        (n, idx) =>
          `${idx + 1}. [${TYPE_META[n.type]?.label || n.type}] ${n.title} — ${n.actorName} (${n.actorEmail}) · ${formatShortDateTime(n.createdAt)}\n   ${n.message}`
      ),
      '',
      'Open OfferDesk to manage all offers: https://sarlayash.github.io/SarlaYash-Blessings-Internships-2027/',
    ].join('\n');
    return {
      gmailHref: buildAdminNotifyGmailHref(subject, body),
      mailtoHref: buildAdminNotifyMailtoHref(subject, body),
    };
  }, [notifications, unreadCount]);

  return (
    <div className="space-y-5">
      {/* Top action strip */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">
            {unreadCount > 0
              ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`
              : 'All caught up'}
          </h2>
          <p className="text-[12.5px] text-[#64748B] mt-0.5 leading-relaxed">
            Alerts log every learner sign-in, offer view, PDF download, acknowledgment, acceptance, and question. Forward digests to{' '}
            <span className="font-mono text-[#334155] break-all">{ADMIN_NOTIFICATION_EMAILS.join(' & ')}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifications.length > 0 && (
            <>
              <a
                href={emailDigest.gmailHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                Email Digest (Gmail)
              </a>
              <a
                href={emailDigest.mailtoHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                Mail App
              </a>
            </>
          )}
          <button
            type="button"
            onClick={onOpenSecurity}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Blocked Users ({blockedEmails.size})
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md hover:bg-[#DCFCE7] cursor-pointer whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {/* Filters + List */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `All (${notifications.length})`],
              ['unread', `Unread (${unreadCount})`],
              ['acceptances', 'Acceptances'],
              ['access', 'Access & PDFs'],
              ['questions', 'Questions'],
            ] as Array<[FilterKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === key
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 bg-[#F1F5F9] rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Bell className="w-8 h-8 text-[#94A3B8] mx-auto mb-2.5" />
            <h3 className="text-[15px] font-semibold text-[#0F172A]">
              No notifications yet
            </h3>
            <p className="text-[13px] text-[#64748B] mt-1 max-w-md mx-auto">
              Whenever an intern signs in with Google, opens or downloads their offer letter, acknowledges the terms, accepts, or sends a question, you will see it here immediately.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F1F5F9]">
            {filtered.map((n) => {
              const meta = TYPE_META[n.type] || TYPE_META.offer_viewed;
              return (
                <li
                  key={n.id}
                  className={`px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 transition-colors ${
                    !n.read ? 'bg-[#F8FAFC]' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 shrink-0">{meta.icon}</div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {!n.read && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#7F1D1D] shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <span className="text-[13.5px] font-semibold text-[#0F172A]">
                          {n.title}
                        </span>
                        <span className={`text-[11.5px] font-medium ${meta.tone}`}>
                          {meta.label}
                        </span>
                        {n.offerRef && (
                          <span className="font-mono text-[11px] text-[#64748B]">
                            {n.offerRef}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-[#334155] leading-relaxed">{n.message}</p>
                      <div className="text-[11.5px] text-[#64748B] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-[#475569]">{n.actorName}</span>
                        <span className="font-mono break-all">{n.actorEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatShortDateTime(n.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center sm:justify-end gap-1.5 pl-7 sm:pl-0 shrink-0">
                    {n.actorEmail &&
                      n.actorEmail.trim().toLowerCase() !== ADMIN_EMAIL &&
                      (blockedEmails.has(n.actorEmail.trim().toLowerCase()) ? (
                        <button
                          type="button"
                          onClick={() => onUnblockUser(n.actorEmail)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded hover:bg-[#DCFCE7] cursor-pointer whitespace-nowrap"
                        >
                          <Unlock className="w-3 h-3" />
                          Unblock
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onBlockUser(
                              n.actorEmail,
                              n.actorName,
                              `Blocked from alert: ${n.title}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded hover:bg-[#FEE2E2] cursor-pointer whitespace-nowrap"
                        >
                          <Ban className="w-3 h-3" />
                          Block
                        </button>
                      ))}
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n.id)}
                        className="px-2.5 py-1 text-[11.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
