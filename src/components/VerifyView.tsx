import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Loader2,
  Mail,
  QrCode,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from '../lib/brand';
import { lookupOfferRegistry, OfferRegistryRecord } from '../lib/storage';
import { verifyOfferToken } from '../lib/verification';

interface VerifyViewProps {
  initialToken: string;
  onBack: () => void;
}

type LiveRegistryState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'verified'; record: OfferRegistryRecord }
  | { kind: 'revoked'; record: OfferRegistryRecord }
  | { kind: 'mismatch'; record: OfferRegistryRecord }
  | { kind: 'not_found' }
  | { kind: 'unavailable' };

export const VerifyView: React.FC<VerifyViewProps> = ({ initialToken, onBack }) => {
  const [input, setInput] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);
  const [liveState, setLiveState] = useState<LiveRegistryState>({ kind: 'idle' });

  const result = useMemo(
    () => (activeToken ? verifyOfferToken(activeToken) : null),
    [activeToken]
  );

  // Check live Firestore registry for issuance & revocation status whenever checksum passes
  useEffect(() => {
    if (!result || result.status !== 'valid') {
      setLiveState({ kind: 'idle' });
      return;
    }
    let cancelled = false;
    setLiveState({ kind: 'checking' });

    lookupOfferRegistry(result.payload.r).then((lookup) => {
      if (cancelled) return;
      if (lookup.state === 'unavailable') {
        setLiveState({ kind: 'unavailable' });
        return;
      }
      if (lookup.state === 'not_found') {
        setLiveState({ kind: 'not_found' });
        return;
      }
      const rec = lookup.record;
      if (rec.status === 'revoked') {
        setLiveState({ kind: 'revoked', record: rec });
      } else if (rec.code && rec.code !== result.payload.c) {
        setLiveState({ kind: 'mismatch', record: rec });
      } else {
        setLiveState({ kind: 'verified', record: rec });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [result]);

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim();
    setActiveToken(cleaned);
    if (cleaned) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}#verify=${encodeURIComponent(
          cleaned.includes('#verify=') ? cleaned.split('#verify=')[1] : cleaned
        )}`
      );
    }
  };

  const isRevoked = liveState.kind === 'revoked';
  const isMismatch = liveState.kind === 'mismatch';
  const isLiveVerified = liveState.kind === 'verified';
  const isChecking = liveState.kind === 'checking';
  const isUnverified = liveState.kind === 'not_found' || liveState.kind === 'unavailable';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 px-4 lg:px-12 border-b border-[#E2E8F0] bg-white flex items-center justify-between gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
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
          <span className="text-[15.5px] font-bold tracking-tight text-[#0F172A] font-display truncate">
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

      <main className="flex-1 max-w-[780px] w-full mx-auto px-4 sm:px-5 py-8 sm:py-10 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0F172A]">
            <ShieldCheck className="w-4 h-4 text-[#15803D]" />
            SarlaYash Blessings Internships 2027
          </div>
          <h1 className="text-[24px] sm:text-[30px] font-bold tracking-tight text-[#0F172A]">
            Offer Letter Verification
          </h1>
          <p className="text-[13.5px] sm:text-[14px] text-[#64748B] max-w-lg mx-auto">
            Verify both the QR integrity checksum and live issuance / revocation status against the official SarlaYash registry.
          </p>
        </div>

        {/* Result Card */}
        {result && result.status === 'valid' && (
          <section
            className={`bg-white rounded-lg overflow-hidden shadow-sm border ${
              isRevoked || isMismatch
                ? 'border-[#FECACA]'
                : isLiveVerified
                ? 'border-[#86EFAC]'
                : isUnverified
                ? 'border-[#FDE68A]'
                : 'border-[#CBD5E1]'
            }`}
          >
            <div
              className={`px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b ${
                isRevoked || isMismatch
                  ? 'bg-[#FEF2F2] border-[#FECACA]'
                  : isLiveVerified
                  ? 'bg-[#F0FDF4] border-[#86EFAC]'
                  : isUnverified
                  ? 'bg-[#FFFBEB] border-[#FDE68A]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0]'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isChecking ? (
                  <Loader2 className="w-6 h-6 text-[#475569] animate-spin shrink-0 mt-0.5" />
                ) : isRevoked ? (
                  <Ban className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
                ) : isMismatch ? (
                  <AlertTriangle className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
                ) : isUnverified ? (
                  <AlertTriangle className="w-6 h-6 text-[#B45309] shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-6 h-6 text-[#15803D] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <h2
                    className={`text-[16px] font-bold ${
                      isRevoked || isMismatch
                        ? 'text-[#991B1B]'
                        : isLiveVerified
                        ? 'text-[#14532D]'
                        : isUnverified
                        ? 'text-[#92400E]'
                        : 'text-[#1E293B]'
                    }`}
                  >
                    {isChecking
                      ? 'Checking Live Registry…'
                      : isRevoked
                      ? 'Offer Revoked / Withdrawn'
                      : isMismatch
                      ? 'Registry Mismatch — Possible Alteration'
                      : isLiveVerified
                      ? 'Verified Active Offer'
                      : liveState.kind === 'not_found'
                      ? 'Unverified — Not Found in Live Registry'
                      : 'Live Registry Unreachable'}
                  </h2>
                  <p
                    className={`text-[12.5px] ${
                      isRevoked || isMismatch
                        ? 'text-[#7F1D1D]'
                        : isLiveVerified
                        ? 'text-[#166534]'
                        : isUnverified
                        ? 'text-[#78350F]'
                        : 'text-[#475569]'
                    }`}
                  >
                    {isChecking
                      ? 'QR checksum passed. Confirming live status with SarlaYash registry…'
                      : isRevoked
                      ? liveState.record.revokedReason ||
                        'This offer letter has been revoked by the administrator and is no longer valid.'
                      : isMismatch
                      ? 'This QR payload does not match the official offer code stored in the live SarlaYash registry.'
                      : isLiveVerified
                      ? 'Both QR integrity checksum and live SarlaYash registry confirm this offer is active.'
                      : liveState.kind === 'not_found'
                      ? 'The QR checksum is mathematically intact, but this reference is not in the official live registry. Do not rely on it without emailing namaste@sarlayash.com.'
                      : 'The QR checksum passed locally, but the live registry could not be reached. Please retry online or confirm at namaste@sarlayash.com.'}
                  </p>
                </div>
              </div>
              <span
                className={`font-mono text-[12.5px] font-semibold bg-white px-3 py-1 rounded border ${
                  isRevoked || isMismatch
                    ? 'text-[#991B1B] border-[#FECACA]'
                    : isLiveVerified
                    ? 'text-[#14532D] border-[#86EFAC]'
                    : isUnverified
                    ? 'text-[#92400E] border-[#FDE68A]'
                    : 'text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {result.payload.c}
              </span>
            </div>

            <div className="p-5 sm:p-6 grid sm:grid-cols-2 gap-x-8 gap-y-4 text-[13.5px]">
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

            <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-5 sm:px-6 py-3.5 text-[12px] text-[#475569] leading-relaxed">
              For official third-party background confirmation, email{' '}
              <a
                href={`mailto:namaste@sarlayash.com?subject=${encodeURIComponent(
                  `Verify Offer ${result.payload.r} (${result.payload.c})`
                )}`}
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
            <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-5 sm:px-6 py-4 flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[16px] font-bold text-[#991B1B]">Verification Failed</h2>
                <p className="text-[13px] text-[#7F1D1D] mt-0.5 leading-relaxed">
                  {result.reason}
                </p>
              </div>
            </div>
            <div className="px-5 sm:px-6 py-4 text-[13px] text-[#475569] leading-relaxed">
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
