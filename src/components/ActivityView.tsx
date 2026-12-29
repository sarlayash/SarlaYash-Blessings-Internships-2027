import React from 'react';
import { formatShortDateTime } from '../lib/defaults';
import { useDeviceMode } from '../lib/deviceMode';
import { ActivityEntry } from '../types';

interface ActivityViewProps {
  entries: ActivityEntry[];
  loading: boolean;
}

const ACTION_LABELS: Record<ActivityEntry['action'], string> = {
  intern_added: 'Intern Added',
  bulk_imported: 'Bulk Import',
  pdf_downloaded: 'PDF Downloaded',
  bulk_zip_downloaded: 'ZIP Export',
  email_opened: 'Email Draft Opened',
  email_copied: 'Email Copied',
  marked_sent: 'Offer Sent',
  template_updated: 'Template Updated',
  intern_deleted: 'Intern Removed',
  learner_accessed: 'Learner Accessed',
  offer_acknowledged: 'Offer Acknowledged',
  offer_accepted: 'Offer Accepted',
  user_blocked: 'User Blocked',
  user_unblocked: 'User Unblocked',
  offer_revoked: 'Offer Revoked',
  offer_reissued: 'Offer Reissued',
  bulletin_published: 'Bulletin Published',
  bulletin_updated: 'Bulletin Updated',
  bulletin_deleted: 'Bulletin Deleted',
};

export const ActivityView: React.FC<ActivityViewProps> = ({ entries, loading }) => {
  const { isMobileMode } = useDeviceMode();

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
      <div className="px-4 sm:px-5 py-4 border-b border-[#E2E8F0]">
        <h2 className="text-[15px] font-semibold text-[#0F172A]">Activity History</h2>
        <p className="text-[12.5px] text-[#64748B] mt-0.5">
          Recent actions across interns, offer letter exports, announcements, and template updates.
        </p>
      </div>

      {loading ? (
        <div className="p-4 sm:p-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-[#F1F5F9] rounded animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <h3 className="text-[15px] font-semibold text-[#0F172A]">No activity recorded yet</h3>
          <p className="text-[13.5px] text-[#64748B] mt-1">
            Events will appear here as you add interns, download PDFs, and send offer letters.
          </p>
        </div>
      ) : isMobileMode ? (
        <ul className="divide-y divide-[#F1F5F9]">
          {entries.map((entry) => (
            <li key={entry.id} className="p-4 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-[#0F172A]">
                  {ACTION_LABELS[entry.action] || entry.action}
                </span>
                <span className="text-[11px] text-[#64748B] tabular-nums shrink-0">
                  {formatShortDateTime(entry.createdAt)}
                </span>
              </div>
              <p className="text-[13px] text-[#334155] leading-snug break-words">
                {entry.summary}
              </p>
              {(entry.internEmail || entry.offerRef) && (
                <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] font-mono text-[#64748B]">
                  {entry.offerRef && <span>{entry.offerRef}</span>}
                  {entry.internEmail && <span className="break-all">{entry.internEmail}</span>}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-medium text-[#64748B]">
                <th className="py-2.5 px-5">Action</th>
                <th className="py-2.5 px-3">Details</th>
                <th className="py-2.5 px-3">Reference</th>
                <th className="py-2.5 px-5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-5 font-medium text-[#0F172A] whitespace-nowrap">
                    {ACTION_LABELS[entry.action] || entry.action}
                  </td>
                  <td className="py-3 px-3 text-[#334155]">
                    {entry.summary}
                    {entry.internEmail && (
                      <span className="text-[#94A3B8] ml-1.5 text-[12px]">
                        · {entry.internEmail}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                    {entry.offerRef || '—'}
                  </td>
                  <td className="py-3 px-5 text-right text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                    {formatShortDateTime(entry.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
