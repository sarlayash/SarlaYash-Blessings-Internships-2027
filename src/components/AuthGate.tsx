import React from 'react';
import { Mail, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { createDefaultTemplate, resolveOfferForIntern } from '../lib/defaults';
import { ADMIN_EMAIL } from '../lib/firebase';
import { OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';
import { OfferLetterPreview } from './OfferLetterPreview';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onSignIn: () => void;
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

export const AuthGate: React.FC<AuthGateProps> = ({
  onSignIn,
  isSigningIn,
  error,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar: 3 clean zones */}
      <header className="h-16 px-5 lg:px-12 border-b border-[#E2E8F0] bg-white flex items-center justify-between gap-4 sticky top-0 z-20">
        <span className="text-[18px] font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 font-display">
          OfferDesk
        </span>
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="#verify"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
            Verify Offer
          </a>
          <PWAInstallButton variant="header" />
          <a
            href="#admin-login"
            className="hidden sm:inline-flex items-center px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
          >
            Admin Sign In
          </a>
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

      {/* Public Program Overview + Fixed Admin Access */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-5 lg:px-12 py-10 lg:py-14 space-y-12">
        <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-10 lg:gap-14 items-start">
          {/* Left: Public program information + Admin Sign In */}
          <div className="space-y-8">
            <div>
              <p className="text-[13px] font-medium text-[#7F1D1D] mb-2.5">
                SarlaYash Learning Solutions LLP · Starts January 5, 2027
              </p>
              <h1
                className="text-[32px] sm:text-[42px] font-bold leading-[1.12] tracking-[-0.025em] text-[#0F172A] mb-4"
                style={{ textWrap: 'balance' }}
              >
                SarlaYash Blessings Internships 2027
              </h1>
              <p className="text-[15.5px] leading-[1.65] text-[#475569] max-w-[60ch]">
                Your potential has no barriers. Train your body, strengthen your mind, build real projects, and prove what you can do — 100% online, open across ages, educational backgrounds, nationalities, regions, and professional titles.
              </p>
            </div>

            {/* Key program schedule grid */}
            <div className="bg-white border border-[#E2E8F0] rounded-lg grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
              <div className="p-4 space-y-3">
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Program Track</div>
                  <div className="text-[14px] font-semibold text-[#0F172A] tabular-nums">30 / 60 / 90 Days</div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Daily Commitment</div>
                  <div className="text-[14px] font-semibold text-[#0F172A]">1 Hour Daily · 100% Online</div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Start Date</div>
                  <div className="text-[14px] font-semibold text-[#0F172A] tabular-nums">05 January 2027</div>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Merit-Based Stipend</div>
                  <div className="text-[13px] text-[#0F172A] leading-snug">
                    <strong>₹2,500–₹5,000</strong> for selected top performers. Not guaranteed to every participant.
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] text-[#64748B]">Commitment Deposit</div>
                  <div className="text-[13px] text-[#0F172A] leading-snug">
                    <strong>₹250 weekly</strong>, refundable after completing the first 30 days, subject to communicated criteria. Not a job-placement fee.
                  </div>
                </div>
              </div>
            </div>

            {/* Public Apply CTA */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="mailto:namaste@sarlayash.com?subject=Application%20-%20SarlaYash%20Blessings%20Internships%202027"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-medium text-white bg-[#7F1D1D] rounded-md hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0"
              >
                <Mail className="w-4 h-4" />
                Apply: namaste@sarlayash.com
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <PWAInstallButton variant="banner" />
            </div>

            {/* Restricted Admin Sign-In Box */}
            <div
              id="admin-login"
              className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4 scroll-mt-24"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#0F172A] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#475569]" />
                    Administrator Access
                  </h2>
                  <p className="text-[13px] text-[#64748B] mt-1">
                    Restricted exclusively to <span className="font-mono text-[#0F172A]">{ADMIN_EMAIL}</span> to add interns, download PDFs, and dispatch offer letters.
                  </p>
                </div>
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
                <span>{isSigningIn ? 'Verifying admin account…' : 'Sign in with Google'}</span>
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

          {/* Right: Illustrative official offer letter preview */}
          <div className="bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg p-5 lg:p-6">
            <div className="text-[11.5px] text-[#64748B] mb-3 flex items-center justify-between">
              <span>Official offer letter format</span>
              <span className="font-mono tabular-nums">A4 · Vector PDF</span>
            </div>
            <div className="max-h-[540px] overflow-hidden relative">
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
