import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Mail,
  QrCode,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';
import { verifyOfferToken } from '../lib/verification';

interface VerifyViewProps {
  initialToken: string;
  onBack: () => void;
}

export const VerifyView: React.FC<VerifyViewProps> = ({ initialToken, onBack }) => {
  const [input, setInput] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);

  const result = useMemo(
    () => (activeToken ? verifyOfferToken(activeToken) : null),
    [activeToken]
  );

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveToken(input.trim());
    if (input.trim()) {
      window.history.replaceState(null, '', `${window.location.pathname}#verify=${encodeURIComponent(input.trim().includes('#verify=') ? input.trim().split('#verify=')[1] : input.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 px-5 lg:px-12 border-b border-[#E2E8F0] bg-white flex items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-[#CBD5E1]" aria-hidden="true">|</span>
          <img
            src={APP_LOGO_URL}
            alt="SarlaYash OfferDesk logo"
            className="w-7 h-7 rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70"
          />
          <span className="text-[16px] font-bold tracking-tight text-[#0F172A] font-display truncate">
            OfferDesk Verification
          </span>
        </div>
        <a
          href="mailto:namaste@sarlayash.com"
          className="hidden sm:inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#334155] hover:text-[#0F172A]"
        >
          <Mail className="w-3.5 h-3.5" />
          namaste@sarlayash.com
        </a>
      </header>

      {/* Official SarlaYash stage banner */}
      <section className="w-full bg-[#08080A] border-b-[3px] border-[#CAA040]">
        <div className="max-w-[1040px] mx-auto">
          <img
            src={OFFICIAL_BANNER_URL}
            alt="SarlaYash Learning Solutions LLP"
            referrerPolicy="no-referrer"
            className="w-full h-auto block object-cover"
            style={{ aspectRatio: '1247 / 333' }}
          />
        </div>
      </section>

      <main className="flex-1 max-w-[780px] w-full mx-auto px-5 py-10 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0F172A]">
            <ShieldCheck className="w-4 h-4 text-[#15803D]" />
            SarlaYash Blessings Internships 2027
          </div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
            Offer Letter Verification
          </h1>
          <p className="text-[14px] text-[#64748B] max-w-lg mx-auto">
            Confirm the details and integrity checksum encoded in a SarlaYash offer letter QR code.
          </p>
        </div>

        {/* Result Card */}
        {result && result.status === 'valid' && (
          <section className="bg-white border border-[#BBF7D0] rounded-lg overflow-hidden shadow-sm">
            <div className="bg-[#F0FDF4] border-b border-[#BBF7D0] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0" />
                <div>
                  <h2 className="text-[16px] font-bold text-[#14532D]">
                    Offer Record Checksum Valid
                  </h2>
                  <p className="text-[12.5px] text-[#166534]">
                    QR payload matches its original integrity code without modification.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[12.5px] font-semibold text-[#14532D] bg-white border border-[#BBF7D0] px-3 py-1 rounded">
                {result.payload.c}
              </span>
            </div>

            <div className="p-6 grid sm:grid-cols-2 gap-x-8 gap-y-4 text-[13.5px]">
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Recipient Name</div>
                <div className="font-semibold text-[#0F172A] mt-0.5">{result.payload.n}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Offer Reference</div>
                <div className="font-mono font-semibold text-[#0F172A] mt-0.5">{result.payload.r}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Registered Email (Masked)</div>
                <div className="font-mono text-[#334155] mt-0.5">{result.payload.e}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Organization</div>
                <div className="text-[#0F172A] mt-0.5">{result.payload.o}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[11.5px] text-[#64748B] font-medium">Program / Role</div>
                <div className="text-[#0F172A] font-medium mt-0.5">{result.payload.rl}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Start Date</div>
                <div className="text-[#0F172A] mt-0.5">{result.payload.sd}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Duration &amp; Mode</div>
                <div className="text-[#0F172A] mt-0.5">
                  {result.payload.d} · {result.payload.wm}
                </div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Issue Date</div>
                <div className="text-[#0F172A] mt-0.5">{result.payload.id}</div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#64748B] font-medium">Authorized Signatory</div>
                <div className="text-[#0F172A] mt-0.5">{result.payload.s}</div>
              </div>
            </div>

            <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-6 py-3.5 text-[12px] text-[#475569] leading-relaxed">
              This page checks the integrity of the data encoded inside the scanned QR code. For official third-party background confirmation, email{' '}
              <a
                href={`mailto:namaste@sarlayash.com?subject=${encodeURIComponent(`Verify Offer ${result.payload.r} (${result.payload.c})`)}`}
                className="font-medium text-[#1E3A8A] hover:underline"
              >
                namaste@sarlayash.com
              </a>{' '}
              quoting reference <span className="font-mono">{result.payload.r}</span>.
            </div>
          </section>
        )}

        {result && result.status === 'invalid' && (
          <section
            role="alert"
            className="bg-white border border-[#FECACA] rounded-lg overflow-hidden shadow-sm"
          >
            <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-6 py-4 flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[16px] font-bold text-[#991B1B]">
                  Verification Failed
                </h2>
                <p className="text-[13px] text-[#7F1D1D] mt-0.5 leading-relaxed">
                  {result.reason}
                </p>
              </div>
            </div>
            <div className="px-6 py-4 text-[13px] text-[#475569] leading-relaxed">
              If you believe this is a mistake, contact{' '}
              <a
                href="mailto:namaste@sarlayash.com?subject=Offer%20Verification%20Inquiry"
                className="font-medium text-[#1E3A8A] hover:underline"
              >
                namaste@sarlayash.com
              </a>{' '}
              with a copy of the offer letter.
            </div>
          </section>
        )}

        {/* Manual verify input */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3">
          <label
            htmlFor="verify-input"
            className="flex items-center gap-2 text-[13.5px] font-semibold text-[#0F172A]"
          >
            <QrCode className="w-4 h-4 text-[#475569]" />
            Verify another offer link or QR code payload
          </label>
          <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="verify-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste the full #verify=... link from an offer letter"
              className="flex-1 h-[40px] px-3.5 text-[13px] font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15"
            />
            <button
              type="submit"
              className="h-[40px] px-5 inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              Verify Offer
            </button>
          </form>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white px-5 py-4 text-center text-[12px] text-[#64748B]">
        SarlaYash Learning Solutions LLP · Legacy of Values. Future of Learning. · Powered By Kapil
      </footer>
    </div>
  );
};
