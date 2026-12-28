import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Mail,
  Play,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  createDefaultTemplate,
  OFFICIAL_WHATSAPP_GROUP_URL,
  PROGRAM_FAQS,
  resolveOfferForIntern,
  TECHNICAL_DOMAINS,
} from '../lib/defaults';
import { DeviceModeToggle, useDeviceMode } from '../lib/deviceMode';
import { ADMIN_EMAIL } from '../lib/firebase';
import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from '../lib/brand';
import { OfferLetterPreview } from './OfferLetterPreview';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onSignIn: () => void;
  onOpenIntroVideo: () => void;
  isSigningIn: boolean;
  error: string | null;
}

const sampleTemplate = createDefaultTemplate('Kapil Narula', 'namaste@sarlayash.com');
const illustrativeOffer = resolveOfferForIntern(sampleTemplate, {
  id: 'template-preview',
  name: '[Intern Full Name]',
  email: '[intern@email.com]',
  offerRef: 'SYB-2027-0001',
  issueDate: '2026-12-27',
});

const JOURNEY_STEPS = [
  'Discover',
  'Learn',
  'Build',
  'Demonstrate',
  'Receive Feedback',
  'Improve',
];

export const AuthGate: React.FC<AuthGateProps> = ({
  onSignIn,
  onOpenIntroVideo,
  isSigningIn,
  error,
}) => {
  const { isMobileMode } = useDeviceMode();
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header
        className={`${
          isMobileMode ? 'h-14 px-3' : 'h-16 px-5 lg:px-12'
        } border-b border-[#E2E8F0] bg-white flex items-center justify-between gap-2 sticky top-0 z-20`}
      >
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <img
            src={APP_LOGO_URL}
            alt="SarlaYash OfferDesk logo"
            className={`${isMobileMode ? 'w-7 h-7' : 'w-8 h-8'} rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70`}
          />
          <span className={`${isMobileMode ? 'text-[15.5px]' : 'text-[18px]'} font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 font-display`}>
            OfferDesk
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <DeviceModeToggle compact={isMobileMode} />
          {!isMobileMode && (
            <button
              type="button"
              onClick={onOpenIntroVideo}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#7F1D1D] bg-[#FEF2F2] border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Intro Video
            </button>
          )}
          {!isMobileMode && (
            <a
              href="#faqs"
              className="hidden md:inline-flex items-center px-3 py-2 text-[12.5px] font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap"
            >
              FAQs
            </a>
          )}
          <a
            href="#verify"
            className={`inline-flex items-center gap-1.5 ${
              isMobileMode ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-2 text-[12.5px]'
            } font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
            <span>{isMobileMode ? 'Verify' : 'Verify Offer'}</span>
          </a>
          {!isMobileMode && <PWAInstallButton variant="header" />}
          {!isMobileMode && (
            <a
              href="#portal-login"
              className="inline-flex items-center px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </a>
          )}
        </div>
      </header>

      {/* Full-width official SarlaYash stage banner */}
      <section className="w-full bg-[#08080A] border-b-[3px] border-[#CAA040]">
        <div className="max-w-[1280px] mx-auto">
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
        className={`flex-1 w-full mx-auto ${
          isMobileMode ? 'max-w-[560px] px-4 py-6 space-y-10' : 'max-w-[1280px] px-5 lg:px-12 py-10 lg:py-14 space-y-16'
        }`}
      >
        {/* Hero + Sign In + Offer Preview */}
        <div className={isMobileMode ? 'space-y-8' : 'grid lg:grid-cols-[1.08fr_0.92fr] gap-10 lg:gap-14 items-start'}>
          <div className="space-y-7">
            <div>
              <p className="text-[13px] font-semibold text-[#7F1D1D] mb-2.5">
                SarlaYash Learning Solutions LLP · Starts 05 January 2027
              </p>
              <h1
                className="text-[31px] sm:text-[42px] font-bold leading-[1.12] tracking-[-0.025em] text-[#0F172A] mb-4"
                style={{ textWrap: 'balance' }}
              >
                Before you join an internship, ask questions. We respect that.
              </h1>
              <p className="text-[15.5px] leading-[1.65] text-[#475569] max-w-[60ch]">
                An opportunity should come with clarity — not confusion.{' '}
                <strong className="text-[#0F172A]">Don’t just learn. Build something you can prove.</strong>{' '}
                Open across age groups, educational backgrounds, nationalities, regions, and professional titles.
              </p>
            </div>

            {/* Key 2027 Programme schedule */}
            <div className="bg-white border border-[#E2E8F0] rounded-lg grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
              <div className="p-4 space-y-3">
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Start Date &amp; Duration</div>
                  <div className="text-[14px] font-semibold text-[#0F172A] tabular-nums">
                    05 January 2027 · 30 / 60 / 90 Days
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Commitment</div>
                  <div className="text-[14px] font-semibold text-[#0F172A]">
                    1 Hour Daily · 20 Working Days / Month
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Mode</div>
                  <div className="text-[14px] font-semibold text-[#0F172A]">100% Online</div>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Merit-Based Stipend</div>
                  <div className="text-[13px] text-[#0F172A] leading-snug">
                    <strong>₹2,500–₹5,000</strong> for selected top performers based on evaluation. Not guaranteed to every participant.
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Commitment Deposit</div>
                  <div className="text-[13px] text-[#0F172A] leading-snug">
                    <strong>₹250 weekly</strong>, refundable after completing the first 30 days per written criteria shared before payment. Not a job-placement fee.
                  </div>
                </div>
              </div>
            </div>

            {/* Public Apply CTA */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`mailto:namaste@sarlayash.com?subject=${encodeURIComponent(
                  'Application — SarlaYash Blessings Internships 2027'
                )}&body=${encodeURIComponent(
                  'Name:\nPreferred Duration (30 / 60 / 90 days):\nSpecific Domain or Role:'
                )}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-medium text-white bg-[#7F1D1D] rounded-md hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0"
              >
                <Mail className="w-4 h-4" />
                Apply: namaste@sarlayash.com
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={onOpenIntroVideo}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 text-[#7F1D1D] fill-current" />
                Watch Intro
              </button>
              <PWAInstallButton variant="banner" />
            </div>

            {/* Google Sign-In Box (Learners + Fixed Admin) */}
            <div
              id="portal-login"
              className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4 scroll-mt-24"
            >
              <div>
                <h2 className="text-[16px] font-semibold text-[#0F172A] flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#475569]" />
                  Sign in to OfferDesk Portal
                </h2>
                <p className="text-[13px] text-[#64748B] mt-1 leading-relaxed">
                  <strong>Learners:</strong> Sign in with your Google email to view, download, acknowledge, and accept your QR-verified offer letter.<br />
                  <strong>Administrator:</strong> Restricted exclusively to{' '}
                  <span className="font-mono text-[#0F172A]">{ADMIN_EMAIL}</span>.
                </p>
              </div>

              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button w-full sm:w-auto min-w-[250px]"
              >
                <span className="gsi-material-button-icon" aria-hidden="true">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </span>
                <span>{isSigningIn ? 'Signing in…' : 'Sign in with Google'}</span>
              </button>

              {error && (
                <div
                  role="alert"
                  className="px-4 py-3 text-[13px] leading-relaxed text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
                >
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Right: Illustrative official QR-verified offer letter preview */}
          <div className="bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg p-5 lg:p-6">
            <div className="text-[11.5px] text-[#64748B] mb-3 flex items-center justify-between">
              <span>Official QR-verified offer letter format</span>
              <span className="font-mono tabular-nums">A4 · Vector PDF</span>
            </div>
            <div className="max-h-[560px] overflow-hidden relative">
              <OfferLetterPreview offer={illustrativeOffer} compact />
              <div
                className="absolute inset-x-0 bottom-0 h-16 pointer-events-none"
                style={{
                  background: 'linear-gradient(to top, rgba(255,255,255,0.95), rgba(255,255,255,0))',
                }}
              />
            </div>
          </div>
        </div>

        {/* How We Think + Technical Domains */}
        <section className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-start border-t border-[#E2E8F0] pt-12">
          <div className="space-y-4">
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
              How we think at SarlaYash
            </h2>
            <p className="text-[14.5px] text-[#64748B] leading-relaxed max-w-[60ch]">
              An internship should not be reduced to{' '}
              <span className="line-through text-[#94A3B8]">
                Join → Attend → Submit → Certificate.
              </span>{' '}
              We want learners to build real habits and verifiable proof of work:
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {JOURNEY_STEPS.map((step, idx) => (
                <React.Fragment key={step}>
                  <span className="px-3.5 py-2 bg-white border border-[#E2E8F0] rounded-md text-[13px] font-semibold text-[#0F172A]">
                    {step}
                  </span>
                  {idx < JOURNEY_STEPS.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                  )}
                </React.Fragment>
              ))}
            </div>
            <p className="text-[13.5px] text-[#475569] leading-relaxed pt-2 max-w-[60ch]">
              <strong>Who can participate?</strong> We welcome applications across age groups, educational backgrounds, nationalities, regions, and professional titles. What matters is your willingness to learn, contribute, collaborate, and demonstrate progress.
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3">
            <h3 className="text-[15px] font-bold text-[#0F172A]">
              Practical Technology Domains
            </h3>
            <p className="text-[12.5px] text-[#64748B]">
              Depending on selected domain, role, and available project scope:
            </p>
            <ul className="divide-y divide-[#F1F5F9] text-[13.5px] text-[#1E293B]">
              {TECHNICAL_DOMAINS.map((domain) => (
                <li key={domain} className="py-2.5 first:pt-1 last:pb-0 font-medium">
                  {domain}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Full 5 FAQs Accordion */}
        <section id="faqs" className="border-t border-[#E2E8F0] pt-12 scroll-mt-20 space-y-6">
          <div className="max-w-2xl">
            <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
              Frequently Asked Questions
            </h2>
            <p className="text-[14.5px] text-[#64748B] mt-1.5">
              Clear answers about the commitment deposit, refund policy, technical projects, mentorship, and certificates.
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
            {PROGRAM_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <span className="text-[14.5px] font-semibold text-[#0F172A]">
                      {idx + 1}. {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-0.5 text-[14px] text-[#475569] leading-relaxed max-w-[78ch]">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Apply Banner */}
        <section className="bg-[#0F172A] text-white rounded-lg px-6 sm:px-8 py-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-[20px] sm:text-[22px] font-bold">
              Interested in SarlaYash Blessings Internships 2027?
            </h2>
            <p className="text-[13.5px] text-[#CBD5E1] leading-relaxed">
              Email us with your <strong>name</strong>, <strong>preferred duration</strong> (30 / 60 / 90 days), and <strong>specific domain or role</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`mailto:namaste@sarlayash.com?subject=${encodeURIComponent(
                'Application — SarlaYash Blessings Internships 2027'
              )}&body=${encodeURIComponent(
                'Name:\nPreferred Duration (30 / 60 / 90 days):\nSpecific Domain or Role:'
              )}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-[#0F172A] bg-white rounded-md hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
            >
              <Mail className="w-4 h-4" />
              namaste@sarlayash.com
            </a>
            <a
              href={OFFICIAL_WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold text-white bg-[#15803D] rounded-md hover:bg-[#166534] transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Join WhatsApp Group
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white px-5 lg:px-12 py-5">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#64748B]">
          <span>SarlaYash Learning Solutions LLP · Legacy of Values. Future of Learning.</span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <a href="#verify" className="hover:text-[#0F172A] transition-colors font-medium">
              Verify Offer
            </a>
            <span aria-hidden="true">·</span>
            <span>Powered By Kapil</span>
            <span aria-hidden="true">·</span>
            <a
              href="mailto:namaste@sarlayash.com"
              className="hover:text-[#0F172A] transition-colors"
            >
              namaste@sarlayash.com
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/sarlayash/SarlaYash-Blessings-Internships-2027"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#0F172A] transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
