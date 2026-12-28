import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  createDefaultTemplate,
  DURATION_PRESETS,
  getTodayIso,
  resolveOfferForIntern,
} from '../lib/defaults';
import { useDeviceMode } from '../lib/deviceMode';
import { downloadOfferPdf } from '../lib/pdfGenerator';
import { LetterStyle, OfferTemplate } from '../types';
import { OfferLetterPreview } from './OfferLetterPreview';

interface BuilderViewProps {
  template: OfferTemplate;
  adminName?: string | null;
  adminEmail?: string | null;
  onSaveTemplate: (next: OfferTemplate) => Promise<void>;
}

type BuilderTab = 'brand' | 'terms' | 'letter' | 'email';

const STYLE_OPTIONS: Array<{ id: LetterStyle; label: string; desc: string }> = [
  { id: 'executive', label: 'Executive Classic', desc: 'Top accent bar & formal corporate grid' },
  { id: 'editorial', label: 'Editorial Serif', desc: 'Centered masthead & classical serif type' },
  { id: 'modern', label: 'Modern Minimal', desc: 'Clean left rule & airy typography' },
];

const PLACEHOLDER_TOKENS = [
  '{{name}}',
  '{{role}}',
  '{{department}}',
  '{{company}}',
  '{{startDate}}',
  '{{duration}}',
  '{{workMode}}',
  '{{location}}',
  '{{stipend}}',
  '{{deadline}}',
  '{{offerRef}}',
  '{{signatoryName}}',
];

export const BuilderView: React.FC<BuilderViewProps> = ({
  template,
  adminName,
  adminEmail,
  onSaveTemplate,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState<OfferTemplate>(template);
  const [tab, setTab] = useState<BuilderTab>('brand');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(template);
  }, [template.updatedAt]);

  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(template), [draft, template]);

  const sampleOffer = useMemo(
    () =>
      resolveOfferForIntern(draft, {
        id: 'sample-preview',
        name: 'Sample Intern Name',
        email: 'intern@example.com',
        offerRef: `${(draft.offerPrefix || 'SYB').toUpperCase()}-2027-${String(draft.nextSequence || 1).padStart(4, '0')}`,
        issueDate: getTodayIso(),
      }),
    [draft]
  );

  const update = <K extends keyof OfferTemplate>(key: K, value: OfferTemplate[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (savedNotice) setSavedNotice(false);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 1_200_000) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update('logoDataUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveTemplate(draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    const fresh = createDefaultTemplate(adminName, adminEmail);
    fresh.nextSequence = draft.nextSequence;
    setDraft(fresh);
  };

  const updateTermBullet = (index: number, value: string) => {
    const next = [...draft.termsBullets];
    next[index] = value;
    update('termsBullets', next);
  };

  const removeTermBullet = (index: number) => {
    update(
      'termsBullets',
      draft.termsBullets.filter((_, idx) => idx !== index)
    );
  };

  const addTermBullet = () => {
    update('termsBullets', [...draft.termsBullets, '']);
  };

  return (
    <div className="space-y-5">
      {/* Top action bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md overflow-x-auto">
          {(
            [
              ['brand', 'Letterhead & Style'],
              ['terms', 'Offer Defaults'],
              ['letter', 'Letter Copy'],
              ['email', 'Email Message'],
            ] as Array<[BuilderTab, string]>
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void downloadOfferPdf(sampleOffer);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Sample PDF
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {savedNotice ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Saved
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : isDirty ? 'Save Template' : 'Saved'}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Edit / Preview switcher */}
      {isMobileMode && (
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#E2E8F0] rounded-lg">
          <button
            type="button"
            onClick={() => setMobilePane('edit')}
            className={`h-10 text-[13px] font-semibold rounded-md cursor-pointer ${
              mobilePane === 'edit' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
            }`}
          >
            Edit Details
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`h-10 text-[13px] font-semibold rounded-md cursor-pointer ${
              mobilePane === 'preview' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
            }`}
          >
            Preview Letter
          </button>
        </div>
      )}

      {/* Main split */}
      <div className={isMobileMode ? 'space-y-4' : 'grid xl:grid-cols-[440px_1fr] gap-6 items-start'}>
        {/* Left editor panel */}
        <div className={`bg-white border border-[#E2E8F0] rounded-lg p-4 sm:p-5 space-y-5 ${isMobileMode && mobilePane === 'preview' ? 'hidden' : ''}`}>
          {tab === 'brand' && (
            <>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-2">
                  Letterhead style
                </label>
                <div className="space-y-2">
                  {STYLE_OPTIONS.map((style) => {
                    const active = draft.letterStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => update('letterStyle', style.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0F172A] bg-[#F8FAFC]'
                            : 'border-[#E2E8F0] hover:border-[#CBD5E1] bg-white'
                        }`}
                      >
                        <div className="text-[13px] font-semibold text-[#0F172A]">{style.label}</div>
                        <div className="text-[12px] text-[#64748B]">{style.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-2">
                  Brand ink color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => update('accentColor', preset.value)}
                      className={`h-8 w-8 rounded-md border transition-transform cursor-pointer ${
                        draft.accentColor.toLowerCase() === preset.value.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-[#0F172A] scale-105'
                          : 'border-[#CBD5E1]'
                      }`}
                      style={{ backgroundColor: preset.value }}
                      title={preset.name}
                      aria-label={preset.name}
                    />
                  ))}
                  <input
                    type="color"
                    value={draft.accentColor}
                    onChange={(e) => update('accentColor', e.target.value)}
                    aria-label="Custom brand color"
                    className="h-8 w-10 rounded border border-[#CBD5E1] cursor-pointer p-0.5 bg-white"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] space-y-3.5">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">
                    Company Logo (optional)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {draft.logoDataUrl ? 'Replace Logo' : 'Upload PNG / JPG'}
                    </button>
                    {draft.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => update('logoDataUrl', '')}
                        className="text-[12px] text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Organization Name</label>
                  <input
                    type="text"
                    value={draft.companyName}
                    onChange={(e) => update('companyName', e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Department / Tagline</label>
                  <input
                    type="text"
                    value={draft.companyTagline}
                    onChange={(e) => update('companyTagline', e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Address Line</label>
                  <input
                    type="text"
                    value={draft.companyAddress}
                    onChange={(e) => update('companyAddress', e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Email</label>
                    <input
                      type="text"
                      value={draft.companyEmail}
                      onChange={(e) => update('companyEmail', e.target.value)}
                      className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Phone</label>
                    <input
                      type="text"
                      value={draft.companyPhone}
                      onChange={(e) => update('companyPhone', e.target.value)}
                      placeholder="+1 (555) 010-9900"
                      className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md placeholder:text-[#94A3B8] focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-[1.4fr_0.6fr] gap-3">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Website</label>
                    <input
                      type="text"
                      value={draft.companyWebsite}
                      onChange={(e) => update('companyWebsite', e.target.value)}
                      className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Ref Prefix</label>
                    <input
                      type="text"
                      value={draft.offerPrefix}
                      onChange={(e) => update('offerPrefix', e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-[13px] font-mono border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Signatory Name</label>
                  <input
                    type="text"
                    value={draft.signatoryName}
                    onChange={(e) => update('signatoryName', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Signatory Title</label>
                  <input
                    type="text"
                    value={draft.signatoryTitle}
                    onChange={(e) => update('signatoryTitle', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'terms' && (
            <div className="space-y-3.5">
              <p className="text-[12.5px] text-[#64748B]">
                These defaults automatically populate every offer letter when you add only an intern’s name and email.
              </p>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Default Internship Role</label>
                <input
                  type="text"
                  value={draft.defaultRole}
                  onChange={(e) => update('defaultRole', e.target.value)}
                  className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Department</label>
                <input
                  type="text"
                  value={draft.defaultDepartment}
                  onChange={(e) => update('defaultDepartment', e.target.value)}
                  className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={draft.defaultStartDate}
                    onChange={(e) => update('defaultStartDate', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Duration</label>
                  <input
                    type="text"
                    value={draft.defaultDuration}
                    onChange={(e) => update('defaultDuration', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Work Mode</label>
                  <select
                    value={draft.defaultWorkMode}
                    onChange={(e) => update('defaultWorkMode', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  >
                    <option value="100% Online">100% Online</option>
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Location</label>
                  <input
                    type="text"
                    value={draft.defaultLocation}
                    onChange={(e) => update('defaultLocation', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => update('defaultDuration', preset)}
                    className={`px-2.5 py-1 text-[11.5px] font-medium rounded border transition-colors cursor-pointer ${
                      draft.defaultDuration === preset
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Compensation / Stipend</label>
                <input
                  type="text"
                  value={draft.defaultStipend}
                  onChange={(e) => update('defaultStipend', e.target.value)}
                  placeholder="e.g. $1,200 / month or Unpaid (Academic Credit)"
                  className="w-full px-3 py-2 text-[13.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Working Hours</label>
                <input
                  type="text"
                  value={draft.defaultWorkingHours}
                  onChange={(e) => update('defaultWorkingHours', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-[1.3fr_0.7fr] gap-3">
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Reporting To</label>
                  <input
                    type="text"
                    value={draft.defaultReportingTo}
                    onChange={(e) => update('defaultReportingTo', e.target.value)}
                    className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Accept Window (days)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={draft.defaultDeadlineDays}
                    onChange={(e) => update('defaultDeadlineDays', Number(e.target.value) || 7)}
                    className="w-full px-3 py-2 text-[13px] tabular-nums border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'letter' && (
            <div className="space-y-4">
              <div className="text-[11.5px] text-[#64748B] leading-relaxed">
                Available variables:{' '}
                <span className="font-mono text-[11px] text-[#334155]">
                  {PLACEHOLDER_TOKENS.join(' ')}
                </span>
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Subject Line</label>
                <input
                  type="text"
                  value={draft.letterSubjectLine}
                  onChange={(e) => update('letterSubjectLine', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Greeting</label>
                <input
                  type="text"
                  value={draft.greetingLine}
                  onChange={(e) => update('greetingLine', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Opening Paragraph</label>
                <textarea
                  rows={4}
                  value={draft.openingParagraph}
                  onChange={(e) => update('openingParagraph', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none resize-y"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Role &amp; Responsibilities</label>
                <textarea
                  rows={3}
                  value={draft.responsibilitiesParagraph}
                  onChange={(e) => update('responsibilitiesParagraph', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none resize-y"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[12.5px] font-medium text-[#334155]">Terms &amp; Conditions Bullets</label>
                  <button
                    type="button"
                    onClick={addTermBullet}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1E3A8A] hover:text-[#0F172A] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add clause
                  </button>
                </div>
                {draft.termsBullets.map((bullet, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={bullet}
                      onChange={(e) => updateTermBullet(idx, e.target.value)}
                      className="flex-1 px-3 py-1.5 text-[12.5px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none resize-y"
                    />
                    <button
                      type="button"
                      onClick={() => removeTermBullet(idx)}
                      className="p-2 text-[#94A3B8] hover:text-[#B91C1C] rounded cursor-pointer"
                      aria-label="Remove clause"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Closing Paragraph</label>
                <textarea
                  rows={3}
                  value={draft.closingParagraph}
                  onChange={(e) => update('closingParagraph', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none resize-y"
                />
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to SarlaYash 2027 defaults
              </button>
            </div>
          )}

          {tab === 'email' && (
            <div className="space-y-4">
              <p className="text-[12.5px] text-[#64748B] leading-relaxed">
                This subject and message automatically pre-fill when you open an email draft or copy it to your clipboard.
              </p>
              <div className="text-[11.5px] text-[#64748B] leading-relaxed">
                Variables:{' '}
                <span className="font-mono text-[11px] text-[#334155]">
                  {PLACEHOLDER_TOKENS.join(' ')}
                </span>
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Email Subject Template</label>
                <input
                  type="text"
                  value={draft.emailSubjectTemplate}
                  onChange={(e) => update('emailSubjectTemplate', e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-[#334155] mb-1">Email Body Template</label>
                <textarea
                  rows={14}
                  value={draft.emailBodyTemplate}
                  onChange={(e) => update('emailBodyTemplate', e.target.value)}
                  className="w-full px-3 py-2.5 text-[13px] font-mono leading-relaxed border border-[#CBD5E1] rounded-md focus:border-[#1E3A8A] focus:outline-none resize-y"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right live preview */}
        <div className={`bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg ${isMobileMode ? 'p-3' : 'p-5 lg:p-7 overflow-x-auto'} ${isMobileMode && mobilePane === 'edit' ? 'hidden' : ''}`}>
          <div className="max-w-[794px] mx-auto mb-3 flex items-center justify-between text-[12px] text-[#64748B]">
            <span>{isMobileMode ? 'Mobile-friendly offer preview' : 'Live A4 offer letter preview'}</span>
            <span className="font-mono tabular-nums">
              {draft.letterStyle === 'executive'
                ? 'Executive Classic'
                : draft.letterStyle === 'editorial'
                ? 'Editorial Serif'
                : 'Modern Minimal'}
            </span>
          </div>
          <OfferLetterPreview offer={sampleOffer} />
        </div>
      </div>
    </div>
  );
};
