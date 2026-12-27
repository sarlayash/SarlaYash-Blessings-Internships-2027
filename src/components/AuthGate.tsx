import React from 'react';
import { createDefaultTemplate, resolveOfferForIntern } from '../lib/defaults';
import { OfferLetterPreview } from './OfferLetterPreview';

interface AuthGateProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  error: string | null;
}

const sampleTemplate = createDefaultTemplate('[Signatory Name]', 'hr@company.com');
sampleTemplate.companyName = '[Your Organization]';
sampleTemplate.companyTagline = 'Talent & Internship Operations';
sampleTemplate.companyAddress = '[Office Address · City, State]';
sampleTemplate.companyWebsite = 'www.yourcompany.com';
sampleTemplate.defaultRole = '[Internship Role]';
sampleTemplate.defaultDepartment = '[Department]';
sampleTemplate.defaultStipend = '[Monthly Stipend]';

const illustrativeOffer = resolveOfferForIntern(sampleTemplate, {
  id: 'template-preview',
  name: '[Intern Full Name]',
  email: '[intern@email.com]',
  offerRef: 'OFR-2026-0001',
  issueDate: '2026-12-27',
});

export const AuthGate: React.FC<AuthGateProps> = ({
  onSignIn,
  isSigningIn,
  error,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Clean top bar with single wordmark */}
      <header className="h-16 px-6 lg:px-12 border-b border-[#E2E8F0] bg-white flex items-center justify-between">
        <span className="text-[18px] font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 font-display">
          OfferDesk
        </span>
        <span className="text-[13px] text-[#64748B] whitespace-nowrap shrink-0 hidden sm:inline">
          Internship Offer Letter Studio
        </span>
      </header>

      {/* Main 2-column balanced split */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 lg:px-12 py-12 lg:py-16 grid lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-16 items-center">
        <div className="max-w-[540px]">
          <p className="text-[13px] font-medium text-[#1E3A8A] mb-3">
            Admin workspace · Names &amp; emails in, polished letters out
          </p>
          <h1
            className="text-[36px] sm:text-[44px] font-bold leading-[1.12] tracking-[-0.025em] text-[#0F172A] mb-5"
            style={{ textWrap: 'balance' }}
          >
            Issue professional internship offer letters in seconds.
          </h1>
          <p className="text-[15.5px] leading-[1.65] text-[#475569] mb-8">
            Sign in with your Google account to configure your letterhead once, add interns with just their name and email address, download crisp A4 PDFs individually or in bulk, and open ready-to-send email drafts right in your mail app.
          </p>

          <div className="flex flex-col items-start gap-3">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button min-w-[240px]"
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
                className="mt-2 w-full px-4 py-3 text-[13px] leading-relaxed text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
              >
                {error}
              </div>
            )}
          </div>

          <div className="mt-10 pt-6 border-t border-[#E2E8F0] grid grid-cols-3 gap-6 text-[13px]">
            <div>
              <div className="font-semibold text-[#0F172A]">Name &amp; email only</div>
              <div className="text-[#64748B] mt-0.5 leading-snug">Quick add, paste list, or import CSV</div>
            </div>
            <div>
              <div className="font-semibold text-[#0F172A]">Vector A4 PDFs</div>
              <div className="text-[#64748B] mt-0.5 leading-snug">3 executive styles &amp; bulk ZIP export</div>
            </div>
            <div>
              <div className="font-semibold text-[#0F172A]">Zero email lock-in</div>
              <div className="text-[#64748B] mt-0.5 leading-snug">Pre-filled drafts &amp; one-click copy</div>
            </div>
          </div>
        </div>

        {/* Illustrative template preview (placeholder fields only, no fake data) */}
        <div className="hidden lg:block relative">
          <div className="bg-[#EEF2F6] border border-[#E2E8F0] rounded-lg p-6">
            <div className="text-[11.5px] text-[#64748B] mb-3 flex items-center justify-between">
              <span>Sample letterhead layout</span>
              <span className="font-mono tabular-nums">A4 · Vector PDF</span>
            </div>
            <div className="max-h-[470px] overflow-hidden relative">
              <OfferLetterPreview offer={illustrativeOffer} compact />
              <div
                className="absolute inset-x-0 bottom-0 h-20 pointer-events-none"
                style={{
                  background: 'linear-gradient(to top, rgba(255,255,255,0.96), rgba(255,255,255,0))',
                }}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
