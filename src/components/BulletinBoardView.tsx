import React, { useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  Megaphone,
  Pencil,
  Pin,
  PinOff,
  Play,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../lib/firebase';
import { useDeviceMode } from '../lib/deviceMode';
import {
  BulletinBannerPreset,
  BulletinFormat,
  BulletinRecord,
  BulletinTone,
} from '../types';
import {
  BULLETIN_PRESETS,
  BulletinCard,
  isSafeHttpUrl,
  TONE_META,
} from './BulletinCard';

interface BulletinBoardViewProps {
  bulletins: BulletinRecord[];
  loading: boolean;
  onPublish: (
    draft: Omit<BulletinRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdate: (
    id: string,
    updates: Partial<Omit<BulletinRecord, 'id' | 'createdAt' | 'createdBy'>>
  ) => Promise<void>;
  onDelete: (bulletin: BulletinRecord) => Promise<void>;
  onOpenIntroVideo: () => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected image.'));
    el.src = dataUrl;
  });

  const maxWidth = 960;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image compression is unavailable in this browser.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= 200_000) return out;
  }
  throw new Error('Image is still too large after compression. Choose a smaller banner or paste an HTTPS image link.');
}

export const BulletinBoardView: React.FC<BulletinBoardViewProps> = ({
  bulletins,
  loading,
  onPublish,
  onUpdate,
  onDelete,
  onOpenIntroVideo,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [format, setFormat] = useState<BulletinFormat>('banner');
  const [tone, setTone] = useState<BulletinTone>('important');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [bannerPreset, setBannerPreset] = useState<BulletinBannerPreset>('obsidian');
  const [bannerUrl, setBannerUrl] = useState('');
  const [bannerDataUrl, setBannerDataUrl] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [pinned, setPinned] = useState(true);
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    const live = bulletins.filter((b) => b.active).length;
    const pinnedCount = bulletins.filter((b) => b.pinned && b.active).length;
    const bannerCount = bulletins.filter((b) => b.format === 'banner').length;
    const textCount = bulletins.filter((b) => b.format === 'text').length;
    return { live, pinnedCount, bannerCount, textCount };
  }, [bulletins]);

  const resetForm = () => {
    setEditingId(null);
    setFormat('banner');
    setTone('important');
    setTitle('');
    setMessage('');
    setBannerPreset('obsidian');
    setBannerUrl('');
    setBannerDataUrl('');
    setCtaLabel('');
    setCtaUrl('');
    setPinned(true);
    setActive(true);
    setError(null);
  };

  const startEdit = (item: BulletinRecord) => {
    setEditingId(item.id);
    setFormat(item.format);
    setTone(item.tone);
    setTitle(item.title);
    setMessage(item.message);
    setBannerPreset(item.bannerPreset || 'obsidian');
    setBannerUrl(item.bannerUrl || '');
    setBannerDataUrl(item.bannerDataUrl || '');
    setCtaLabel(item.ctaLabel || '');
    setCtaUrl(item.ctaUrl || '');
    setPinned(Boolean(item.pinned));
    setActive(Boolean(item.active));
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setBannerPreset('custom');
      setBannerDataUrl(compressed);
      setBannerUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (!cleanTitle) {
      setError('Enter a headline for this announcement.');
      return;
    }
    if (!cleanMessage) {
      setError('Enter announcement details for learners.');
      return;
    }
    if (format === 'banner' && bannerPreset === 'custom' && !bannerDataUrl && bannerUrl.trim()) {
      if (!isSafeHttpUrl(bannerUrl.trim(), false)) {
        setError('Custom banner image links must start with https://');
        return;
      }
    }
    if (ctaUrl.trim() && !isSafeHttpUrl(ctaUrl.trim(), true)) {
      setError('Action button link must start with https:// or mailto:');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: cleanTitle.slice(0, 140),
        message: cleanMessage.slice(0, 2000),
        format,
        tone,
        bannerPreset: format === 'banner' ? bannerPreset : 'obsidian',
        bannerUrl: format === 'banner' && bannerPreset === 'custom' && !bannerDataUrl ? bannerUrl.trim() : undefined,
        bannerDataUrl: format === 'banner' && bannerPreset === 'custom' && bannerDataUrl ? bannerDataUrl : undefined,
        ctaLabel: ctaLabel.trim() || undefined,
        ctaUrl: ctaUrl.trim() || undefined,
        pinned,
        active,
      };

      if (editingId) {
        await onUpdate(editingId, payload);
      } else {
        await onPublish({
          ...payload,
          createdBy: ADMIN_EMAIL,
        });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save announcement.');
    } finally {
      setSaving(false);
    }
  };

  const previewRecord: BulletinRecord = {
    id: editingId || 'preview',
    title: title.trim() || 'Orientation Session — Cohort 2027 Starts 05 January',
    message:
      message.trim() ||
      'Please review and acknowledge your QR-verified offer letter before onboarding begins. Our live kickoff details and mentor pairing notes will be posted right here.',
    format,
    tone,
    bannerPreset,
    bannerUrl: bannerUrl.trim() || undefined,
    bannerDataUrl: bannerDataUrl || undefined,
    ctaLabel: ctaLabel.trim() || undefined,
    ctaUrl: ctaUrl.trim() || undefined,
    pinned,
    active,
    createdBy: ADMIN_EMAIL,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return (
    <div className={isMobileMode ? 'space-y-4' : 'space-y-6'}>
      {/* KPI strip */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[#E2E8F0] overflow-hidden">
        <div className={isMobileMode ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5 sm:py-4'}>
          <div className="text-[11px] sm:text-[12px] text-[#64748B]">Live for learners</div>
          <div className={`${isMobileMode ? 'text-[20px]' : 'text-[22px] sm:text-[24px]'} font-bold text-[#15803D] tabular-nums mt-0.5`}>{stats.live}</div>
        </div>
        <div className={isMobileMode ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5 sm:py-4'}>
          <div className="text-[11px] sm:text-[12px] text-[#64748B]">Pinned to top</div>
          <div className={`${isMobileMode ? 'text-[20px]' : 'text-[22px] sm:text-[24px]'} font-bold text-[#92400E] tabular-nums mt-0.5`}>{stats.pinnedCount}</div>
        </div>
        <div className={isMobileMode ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5 sm:py-4'}>
          <div className="text-[11px] sm:text-[12px] text-[#64748B]">Banner posts</div>
          <div className={`${isMobileMode ? 'text-[20px]' : 'text-[22px] sm:text-[24px]'} font-bold text-[#0F172A] tabular-nums mt-0.5`}>{stats.bannerCount}</div>
        </div>
        <div className={isMobileMode ? 'px-3.5 py-2.5' : 'px-4 sm:px-5 py-3.5 sm:py-4'}>
          <div className="text-[11px] sm:text-[12px] text-[#64748B]">Text notices</div>
          <div className={`${isMobileMode ? 'text-[20px]' : 'text-[22px] sm:text-[24px]'} font-bold text-[#1E3A8A] tabular-nums mt-0.5`}>{stats.textCount}</div>
        </div>
      </div>

      {/* Composer + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_0.95fr] gap-4 sm:gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className={`bg-white border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'p-4 space-y-4' : 'p-4 sm:p-6 space-y-5'} min-w-0`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-[#0F172A] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#7F1D1D] shrink-0" />
                {editingId ? 'Edit announcement' : 'Push a new announcement'}
              </h2>
              <p className="text-[12px] sm:text-[12.5px] text-[#64748B] mt-0.5">
                {isMobileMode
                  ? 'Delivered instantly to every learner’s Board & Alerts.'
                  : 'Published announcements appear immediately in every registered learner’s Bulletin Board and Notifications inbox.'}
              </p>
            </div>
            {!isMobileMode && (
              <button
                type="button"
                onClick={onOpenIntroVideo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md hover:bg-[#E2E8F0] cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Watch Intro
              </button>
            )}
          </div>

          {/* Format + Tone */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[12px] font-semibold text-[#334155]">Format</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('banner')}
                  className={`h-[38px] inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium rounded-md border cursor-pointer ${
                    format === 'banner'
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Banner
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('text')}
                  className={`h-[38px] inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium rounded-md border cursor-pointer ${
                    format === 'text'
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  Text Notice
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bulletin-tone" className="text-[12px] font-semibold text-[#334155]">
                Priority / Label
              </label>
              <select
                id="bulletin-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as BulletinTone)}
                className="w-full h-[38px] px-3 text-[13px] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
              >
                {(Object.keys(TONE_META) as BulletinTone[]).map((k) => (
                  <option key={k} value={k}>
                    {TONE_META[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="bulletin-title" className="text-[12px] font-semibold text-[#334155]">
                Headline
              </label>
              <span className="text-[11px] text-[#64748B] tabular-nums">{title.length}/140</span>
            </div>
            <input
              id="bulletin-title"
              type="text"
              maxLength={140}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Cohort 2027 Orientation — Join Live on 05 January"
              className="w-full h-[40px] px-3 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
            />
          </div>

          {/* Message */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="bulletin-message" className="text-[12px] font-semibold text-[#334155]">
                Announcement text
              </label>
              <span className="text-[11px] text-[#64748B] tabular-nums">{message.length}/2000</span>
            </div>
            <textarea
              id="bulletin-message"
              rows={4}
              maxLength={2000}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write clear details, timings, checklists, or instructions for all registered learners…"
              className="w-full px-3 py-2.5 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15 resize-y"
            />
          </div>

          {/* Banner options */}
          {format === 'banner' && (
            <div className="space-y-3 pt-1">
              <label className="text-[12px] font-semibold text-[#334155]">Banner artwork</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BULLETIN_PRESETS.map((preset) => {
                  const selected = bannerPreset === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => {
                        setBannerPreset(preset.key);
                        if (preset.key !== 'custom') {
                          setBannerDataUrl('');
                          setBannerUrl('');
                        }
                      }}
                      className={`rounded-md overflow-hidden border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#0F172A] ring-2 ring-[#0F172A]/20'
                          : 'border-[#CBD5E1] hover:border-[#94A3B8]'
                      }`}
                    >
                      {preset.preview ? (
                        <img
                          src={preset.preview}
                          alt={preset.label}
                          className="w-full h-11 object-cover bg-[#08080A]"
                        />
                      ) : (
                        <div className="w-full h-11 bg-[#F1F5F9] flex items-center justify-center text-[#475569]">
                          <Upload className="w-4 h-4" />
                        </div>
                      )}
                      <div className="px-2 py-1 text-[11px] font-medium text-[#0F172A] truncate bg-white">
                        {preset.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              {bannerPreset === 'custom' && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadBanner}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Banner Image
                    </button>
                    {bannerDataUrl && (
                      <button
                        type="button"
                        onClick={() => setBannerDataUrl('')}
                        className="inline-flex items-center gap-1 text-[12px] text-[#991B1B] hover:underline cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Remove uploaded image
                      </button>
                    )}
                  </div>
                  {!bannerDataUrl && (
                    <input
                      type="url"
                      maxLength={500}
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                      placeholder="Or paste an https:// image link"
                      className="w-full h-[36px] px-3 text-[12.5px] bg-white border border-[#CBD5E1] rounded focus:border-[#1E3A8A] focus:outline-none"
                    />
                  )}
                  <p className="text-[11px] text-[#64748B]">
                    Uploaded images are automatically resized and compressed for fast delivery to all learners.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Optional CTA button */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="bulletin-cta-label" className="text-[12px] font-semibold text-[#334155]">
                Button label <span className="font-normal text-[#94A3B8]">(optional)</span>
              </label>
              <input
                id="bulletin-cta-label"
                type="text"
                maxLength={40}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="e.g., Join Session"
                className="w-full h-[38px] px-3 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="bulletin-cta-url" className="text-[12px] font-semibold text-[#334155]">
                Button link <span className="font-normal text-[#94A3B8]">(https:// or mailto:)</span>
              </label>
              <input
                id="bulletin-cta-url"
                type="text"
                maxLength={500}
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://meet.google.com/…"
                className="w-full h-[38px] px-3 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5 pt-1 text-[13px] text-[#334155]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0F172A]"
              />
              Pin at top of Learner Portal
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 rounded accent-[#15803D]"
              />
              Publish live to all learners
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-[12.5px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-[13px] font-semibold text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:opacity-60 cursor-pointer"
            >
              <Megaphone className="w-4 h-4" />
              {saving ? 'Saving…' : editingId ? 'Save Changes' : active ? 'Push to All Learners' : 'Save Draft'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 text-[13px] font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {/* Live Preview */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[12px] font-semibold text-[#475569]">
            <span>Learner View Preview</span>
            <span className="font-normal text-[#64748B]">
              {active ? 'Live immediately after push' : 'Saved as hidden draft'}
            </span>
          </div>
          <BulletinCard bulletin={previewRecord} unread />
        </div>
      </div>

      {/* Posted Bulletins */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Published &amp; Draft Announcements ({bulletins.length})
            </h2>
            <p className="text-[12.5px] text-[#64748B] mt-0.5">
              Every live announcement is pushed to registered learners’ Bulletin Board and Notifications inbox.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 bg-[#F1F5F9] rounded animate-pulse" />
            ))}
          </div>
        ) : bulletins.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-2">
            <Megaphone className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <h3 className="text-[15px] font-semibold text-[#0F172A]">No announcements posted yet</h3>
            <p className="text-[13.5px] text-[#64748B] max-w-md mx-auto">
              Use the composer above to push a banner or text announcement to all registered learners.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {bulletins.map((item) => (
              <div key={item.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span
                      className={`font-semibold ${
                        item.active ? 'text-[#15803D]' : 'text-[#64748B]'
                      }`}
                    >
                      {item.active ? 'Live' : 'Hidden Draft'}
                    </span>
                    <span className="text-[#CBD5E1]">·</span>
                    <span className="text-[#475569] capitalize">{item.format}</span>
                    {item.pinned && (
                      <>
                        <span className="text-[#CBD5E1]">·</span>
                        <span className="text-[#92400E] font-medium">Pinned</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onUpdate(item.id, { pinned: !item.pinned })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      {item.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                      {item.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdate(item.id, { active: !item.active })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      {item.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {item.active ? 'Hide' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    {confirmDeleteId === item.id ? (
                      <span className="inline-flex items-center gap-1.5 bg-[#FEF2F2] border border-[#FECACA] px-2 py-1 rounded">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDelete(item);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-0.5 text-[11.5px] font-semibold text-white bg-[#991B1B] rounded cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 text-[11.5px] text-[#475569] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-[#991B1B] bg-white border border-[#FECACA] rounded hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <BulletinCard bulletin={item} compact />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
