import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { APP_LOGO_URL } from '../lib/pdfGenerator';

interface PWAInstallButtonProps {
  variant?: 'header' | 'banner' | 'sidebar';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed mobile/desktop app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClasses =
    variant === 'banner'
      ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[13px] font-medium text-white bg-[#0F172A] border border-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'sidebar'
      ? 'w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-[12.5px] font-medium text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-md hover:bg-[#E2E8F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${buttonClasses} ${className}`}
      >
        {isInstallable ? <Download className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
        <span>{isIOS ? 'Install on iPhone' : 'Install Mobile App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={APP_LOGO_URL}
                  alt="OfferDesk app icon"
                  className="w-9 h-9 rounded-lg bg-black object-contain shrink-0 border border-[#CBD5E1]/70"
                />
                <h3 className="text-[16px] font-semibold text-[#0F172A] truncate">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install OfferDesk App'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-[#64748B] hover:text-[#0F172A] p-1 -m-1 rounded cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-4 text-[13.5px] leading-relaxed text-[#475569] space-y-2.5">
              {isIOS ? (
                <>
                  <p>1. Open this page in <strong>Safari</strong> on your iPhone or iPad.</p>
                  <p>2. Tap the <strong>Share</strong> icon in the browser toolbar.</p>
                  <p>3. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                </>
              ) : (
                <>
                  <p><strong>Android (Chrome):</strong> Tap the three-dot menu (<strong>⋮</strong>) and choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</p>
                  <p><strong>Desktop (Chrome / Edge):</strong> Click the install icon in the address bar to save OfferDesk as a standalone app.</p>
                </>
              )}
              <p className="text-[12px] text-[#64748B] pt-1">
                Once installed, OfferDesk launches full-screen from your home screen with offline shell support.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
