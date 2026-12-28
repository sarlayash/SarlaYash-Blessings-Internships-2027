import React from 'react';
import { ExternalLink, Pin } from 'lucide-react';
import obsidianBanner from '../assets/images/bulletin_cohort_banner_1798445488436.jpg';
import emeraldBanner from '../assets/images/bulletin_milestone_gold_1798445529678.jpg';
import { formatShortDateTime } from '../lib/defaults';
import { OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';
import { BulletinBannerPreset, BulletinRecord, BulletinTone } from '../types';

export const BULLETIN_PRESETS: Array<{
  key: BulletinBannerPreset;
  label: string;
  preview: string;
}> = [
  { key: 'obsidian', label: 'Obsidian Gold', preview: obsidianBanner },
  { key: 'emerald', label: 'Emerald Milestone', preview: emeraldBanner },
  { key: 'official', label: 'Official Stage', preview: OFFICIAL_BANNER_URL },
  { key: 'custom', label: 'Custom Image', preview: '' },
];

export const TONE_META: Record<
  BulletinTone,
  { label: string; border: string; accent: string; text: string; bg: string }
> = {
  info: {
    label: 'Announcement',
    border: 'border-[#CBD5E1]',
    accent: 'bg-[#1E3A8A]',
    text: 'text-[#1E3A8A]',
    bg: 'bg-[#EFF6FF]',
  },
  important: {
    label: 'Important',
    border: 'border-[#FCD34D]',
    accent: 'bg-[#B45309]',
    text: 'text-[#92400E]',
    bg: 'bg-[#FFFBEB]',
  },
  celebration: {
    label: 'Milestone',
    border: 'border-[#86EFAC]',
    accent: 'bg-[#15803D]',
    text: 'text-[#166534]',
    bg: 'bg-[#F0FDF4]',
  },
  urgent: {
    label: 'Action Required',
    border: 'border-[#FCA5A5]',
    accent: 'bg-[#991B1B]',
    text: 'text-[#991B1B]',
    bg: 'bg-[#FEF2F2]',
  },
};

export function isSafeHttpUrl(raw?: string, allowMailto = false): boolean {
  const value = (raw || '').trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return true;
    if (allowMailto && parsed.protocol === 'mailto:') return true;
    return false;
  } catch {
    return false;
  }
}

export function resolveBulletinBannerImage(bulletin: {
  bannerPreset?: BulletinBannerPreset;
  bannerUrl?: string;
  bannerDataUrl?: string;
}): string {
  if (bulletin.bannerDataUrl && /^data:image\/(jpeg|png|webp);base64,/.test(bulletin.bannerDataUrl)) {
    return bulletin.bannerDataUrl;
  }
  if (bulletin.bannerPreset === 'custom' && isSafeHttpUrl(bulletin.bannerUrl, false)) {
    return bulletin.bannerUrl!.trim();
  }
  if (bulletin.bannerPreset === 'emerald') return emeraldBanner;
  if (bulletin.bannerPreset === 'official') return OFFICIAL_BANNER_URL;
  if (bulletin.bannerPreset === 'obsidian') return obsidianBanner;
  if (isSafeHttpUrl(bulletin.bannerUrl, false)) return bulletin.bannerUrl!.trim();
  return obsidianBanner;
}

interface BulletinCardProps {
  bulletin: BulletinRecord;
  unread?: boolean;
  onMarkRead?: () => void;
  compact?: boolean;
}

export const BulletinCard: React.FC<BulletinCardProps> = ({
  bulletin,
  unread = false,
  onMarkRead,
  compact = false,
}) => {
  const tone = TONE_META[bulletin.tone] || TONE_META.info;
  const safeCtaUrl = isSafeHttpUrl(bulletin.ctaUrl, true) ? bulletin.ctaUrl!.trim() : '';
  const bannerImg = bulletin.format === 'banner' ? resolveBulletinBannerImage(bulletin) : '';

  if (bulletin.format === 'banner') {
    return (
      <article className="relative rounded-lg overflow-hidden border border-[#1E293B] bg-[#08080A] text-white shadow-sm">
        <img
          src={bannerImg}
          alt={bulletin.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(8,8,10,0.92) 0%, rgba(15,23,42,0.82) 56%, rgba(8,8,10,0.68) 100%)',
          }}
        />
        <div
          className={`relative z-10 ${compact ? 'px-5 py-5' : 'px-6 sm:px-8 py-6 sm:py-8'} flex flex-col justify-between gap-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
            <div className="flex items-center gap-2.5">
              <span className="font-semibold tracking-wide uppercase text-[#E5C16A]">
                {tone.label}
              </span>
              {bulletin.pinned && (
                <span className="inline-flex items-center gap-1 text-[#FDE68A]">
                  <Pin className="w-3 h-3" />
                  Pinned
                </span>
              )}
              {unread && (
                <span className="inline-flex items-center gap-1.5 text-white font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
                  New
                </span>
              )}
            </div>
            <span className="text-[#CBD5E1] font-mono tabular-nums">
              {formatShortDateTime(bulletin.createdAt)}
            </span>
          </div>

          <div className="max-w-2xl space-y-2">
            <h3
              className={`${
                compact ? 'text-[18px]' : 'text-[20px] sm:text-[24px]'
              } font-bold leading-snug tracking-tight text-white`}
            >
              {bulletin.title}
            </h3>
            <p
              className={`${
                compact ? 'text-[13px]' : 'text-[14px]'
              } text-[#E2E8F0] leading-relaxed whitespace-pre-line`}
            >
              {bulletin.message}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {safeCtaUrl && (
              <a
                href={safeCtaUrl}
                target={safeCtaUrl.startsWith('mailto:') ? undefined : '_blank'}
                rel={safeCtaUrl.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-semibold text-[#0F172A] bg-[#E5C16A] rounded-md hover:bg-[#F3D285] transition-colors"
              >
                {bulletin.ctaLabel || 'Open Details'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {unread && onMarkRead && (
              <button
                type="button"
                onClick={onMarkRead}
                className="px-3 py-1.5 text-[12px] font-medium text-white border border-white/30 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
              >
                Mark as read
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`rounded-lg border ${tone.border} bg-white overflow-hidden flex`}
    >
      <div className={`w-1.5 shrink-0 ${tone.accent}`} aria-hidden="true" />
      <div className={`flex-1 ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-2.5 min-w-0`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex items-center gap-2.5">
            <span className={`font-semibold uppercase tracking-wide ${tone.text}`}>
              {tone.label}
            </span>
            {bulletin.pinned && (
              <span className="inline-flex items-center gap-1 text-[#475569] font-medium">
                <Pin className="w-3 h-3" />
                Pinned
              </span>
            )}
            {unread && (
              <span className="inline-flex items-center gap-1.5 text-[#991B1B] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#991B1B]" />
                New
              </span>
            )}
          </div>
          <span className="text-[#64748B] font-mono tabular-nums">
            {formatShortDateTime(bulletin.createdAt)}
          </span>
        </div>

        <h3 className={`${compact ? 'text-[15.5px]' : 'text-[17px]'} font-bold text-[#0F172A] leading-snug`}>
          {bulletin.title}
        </h3>
        <p className="text-[13.5px] text-[#334155] leading-relaxed whitespace-pre-line">
          {bulletin.message}
        </p>

        {(safeCtaUrl || (unread && onMarkRead)) && (
          <div className="flex flex-wrap items-center gap-3 pt-1.5">
            {safeCtaUrl && (
              <a
                href={safeCtaUrl}
                target={safeCtaUrl.startsWith('mailto:') ? undefined : '_blank'}
                rel={safeCtaUrl.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors"
              >
                {bulletin.ctaLabel || 'Open Details'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {unread && onMarkRead && (
              <button
                type="button"
                onClick={onMarkRead}
                className="px-3 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
              >
                Mark as read
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
