import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Laptop, Smartphone } from 'lucide-react';

export type DeviceMode = 'mobile' | 'laptop';

const STORAGE_KEY = 'offerdesk_device_mode_v1';

export function detectSuggestedDeviceMode(): DeviceMode {
  if (typeof window === 'undefined') return 'laptop';
  return window.innerWidth < 900 ? 'mobile' : 'laptop';
}

export function loadSavedDeviceMode(): DeviceMode | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'mobile' || raw === 'laptop') return raw;
    return null;
  } catch {
    return null;
  }
}

export function saveDeviceMode(mode: DeviceMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / private mode failures
  }
}

const MOBILE_BREAKPOINT_PX = 768;

function getViewportWidth(): number {
  if (typeof window === 'undefined') return 1280;
  return window.innerWidth;
}

interface DeviceModeContextValue {
  mode: DeviceMode;
  isMobileMode: boolean;
  isLaptopMode: boolean;
  isNarrowViewport: boolean;
  hasChosen: boolean;
  pickerOpen: boolean;
  suggestedMode: DeviceMode;
  setMode: (next: DeviceMode) => void;
  toggleMode: () => void;
  openPicker: () => void;
  closePicker: () => void;
}

const DeviceModeContext = createContext<DeviceModeContextValue | null>(null);

export const DeviceModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [viewportWidth, setViewportWidth] = useState<number>(() => getViewportWidth());
  const isNarrowViewport = viewportWidth < MOBILE_BREAKPOINT_PX;

  const [suggestedMode] = useState<DeviceMode>(() => detectSuggestedDeviceMode());
  const [savedInitial] = useState<DeviceMode | null>(() => loadSavedDeviceMode());
  const [mode, setModeState] = useState<DeviceMode>(() => savedInitial ?? suggestedMode);
  const [hasChosen, setHasChosen] = useState<boolean>(() => savedInitial !== null);
  const [pickerOpen, setPickerOpen] = useState<boolean>(
    () => savedInitial === null && getViewportWidth() >= MOBILE_BREAKPOINT_PX
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Real narrow phone screens always render Mobile App mode — never a cropped desktop sidebar.
  const effectiveMode: DeviceMode = isNarrowViewport ? 'mobile' : mode;

  useEffect(() => {
    document.documentElement.setAttribute('data-device-mode', effectiveMode);
  }, [effectiveMode]);

  const setMode = useCallback((next: DeviceMode) => {
    if (getViewportWidth() < MOBILE_BREAKPOINT_PX && next === 'laptop') {
      setModeState('mobile');
      setHasChosen(true);
      setPickerOpen(false);
      return;
    }
    setModeState(next);
    setHasChosen(true);
    setPickerOpen(false);
    saveDeviceMode(next);
  }, []);

  const toggleMode = useCallback(() => {
    if (getViewportWidth() < MOBILE_BREAKPOINT_PX) return;
    setModeState((prev) => {
      const next: DeviceMode = prev === 'mobile' ? 'laptop' : 'mobile';
      saveDeviceMode(next);
      setHasChosen(true);
      return next;
    });
  }, []);

  const openPicker = useCallback(() => {
    if (getViewportWidth() < MOBILE_BREAKPOINT_PX) return;
    setPickerOpen(true);
  }, []);

  const closePicker = useCallback(() => {
    setHasChosen(true);
    saveDeviceMode(effectiveMode);
    setPickerOpen(false);
  }, [effectiveMode]);

  const value = useMemo<DeviceModeContextValue>(
    () => ({
      mode: effectiveMode,
      isMobileMode: effectiveMode === 'mobile',
      isLaptopMode: effectiveMode === 'laptop',
      isNarrowViewport,
      hasChosen,
      pickerOpen: !isNarrowViewport && pickerOpen,
      suggestedMode,
      setMode,
      toggleMode,
      openPicker,
      closePicker,
    }),
    [effectiveMode, isNarrowViewport, hasChosen, pickerOpen, suggestedMode, setMode, toggleMode, openPicker, closePicker]
  );

  return <DeviceModeContext.Provider value={value}>{children}</DeviceModeContext.Provider>;
};

export function useDeviceMode(): DeviceModeContextValue {
  const ctx = useContext(DeviceModeContext);
  if (!ctx) {
    return {
      mode: 'laptop',
      isMobileMode: false,
      isLaptopMode: true,
      isNarrowViewport: false,
      hasChosen: true,
      pickerOpen: false,
      suggestedMode: 'laptop',
      setMode: () => {},
      toggleMode: () => {},
      openPicker: () => {},
      closePicker: () => {},
    };
  }
  return ctx;
}

interface DeviceModeToggleProps {
  compact?: boolean;
  className?: string;
}

/**
 * Compact 1-tap Mobile / Laptop switcher pill shown on tablets & desktops (hidden on real phones).
 */
export const DeviceModeToggle: React.FC<DeviceModeToggleProps> = ({
  compact = false,
  className = '',
}) => {
  const { mode, isNarrowViewport, setMode } = useDeviceMode();

  if (isNarrowViewport) return null;

  return (
    <div
      role="group"
      aria-label="Choose Mobile or Laptop layout"
      className={`inline-flex items-center p-0.5 rounded-md bg-[#F1F5F9] border border-[#CBD5E1] shrink-0 ${className}`}
    >
      <button
        type="button"
        onClick={() => setMode('mobile')}
        aria-pressed={mode === 'mobile'}
        title="Switch to Mobile App view"
        className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          mode === 'mobile'
            ? 'bg-[#0F172A] text-white shadow-sm'
            : 'text-[#475569] hover:text-[#0F172A]'
        }`}
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span>Mobile</span>}
      </button>
      <button
        type="button"
        onClick={() => setMode('laptop')}
        aria-pressed={mode === 'laptop'}
        title="Switch to Laptop view"
        className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          mode === 'laptop'
            ? 'bg-[#0F172A] text-white shadow-sm'
            : 'text-[#475569] hover:text-[#0F172A]'
        }`}
      >
        <Laptop className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span>Laptop</span>}
      </button>
    </div>
  );
};

/**
 * First-visit preference prompt: lets desktop/tablet users choose Mobile App or Laptop Workspace once.
 * Narrow phone screens automatically launch in Mobile App mode without interruption.
 */
export const DeviceModePicker: React.FC = () => {
  const { pickerOpen, suggestedMode, setMode, closePicker } = useDeviceMode();

  if (!pickerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#08080A]/75 backdrop-blur-sm flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Choose your device view"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-[#0F172A] px-5 py-4 text-white">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E5C16A]">
            SarlaYash OfferDesk
          </div>
          <h2 className="text-[19px] font-bold mt-1 leading-snug">
            Are you on Mobile or Laptop?
          </h2>
          <p className="text-[13px] text-[#CBD5E1] mt-1">
            We will instantly fit every screen, offer letter, and button to your device — no zooming or cropping. You can switch anytime from the top bar.
          </p>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode('mobile')}
            className={`text-left p-4 rounded-lg border-2 transition-all cursor-pointer flex flex-col gap-2 ${
              suggestedMode === 'mobile'
                ? 'border-[#0F172A] bg-[#F8FAFC] shadow-sm'
                : 'border-[#E2E8F0] bg-white hover:border-[#64748B]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="w-10 h-10 rounded-lg bg-[#0F172A] text-[#E5C16A] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </span>
              {suggestedMode === 'mobile' && (
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#15803D]">
                  Suggested
                </span>
              )}
            </div>
            <div>
              <div className="text-[15px] font-bold text-[#0F172A]">Mobile App</div>
              <p className="text-[12px] text-[#475569] mt-0.5 leading-snug">
                Bottom tab bar, touch-friendly cards, full-width buttons, and easy reading without zoom.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('laptop')}
            className={`text-left p-4 rounded-lg border-2 transition-all cursor-pointer flex flex-col gap-2 ${
              suggestedMode === 'laptop'
                ? 'border-[#0F172A] bg-[#F8FAFC] shadow-sm'
                : 'border-[#E2E8F0] bg-white hover:border-[#64748B]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="w-10 h-10 rounded-lg bg-[#0F172A] text-[#E5C16A] flex items-center justify-center shrink-0">
                <Laptop className="w-5 h-5" />
              </span>
              {suggestedMode === 'laptop' && (
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#15803D]">
                  Suggested
                </span>
              )}
            </div>
            <div>
              <div className="text-[15px] font-bold text-[#0F172A]">Laptop / Desktop</div>
              <p className="text-[12px] text-[#475569] mt-0.5 leading-snug">
                Full sidebar menu, multi-column data tables, and side-by-side A4 offer letter previews.
              </p>
            </div>
          </button>
        </div>

        <div className="px-5 pb-4 text-center">
          <button
            type="button"
            onClick={closePicker}
            className="text-[12px] font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            Continue with {suggestedMode === 'mobile' ? 'Mobile App' : 'Laptop'} view
          </button>
        </div>
      </div>
    </div>
  );
};
