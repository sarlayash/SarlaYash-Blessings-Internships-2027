import React, { useCallback, useEffect, useState } from 'react';
import { APP_LOGO_URL } from '../lib/brand';

type CurtainPhase = 'hold' | 'parting' | 'done';

const DUST_MOTES = [
  { left: '18%', top: '68%', size: 3, delay: '0ms', dur: '6.5s' },
  { left: '31%', top: '52%', size: 4, delay: '600ms', dur: '7.4s' },
  { left: '44%', top: '76%', size: 3, delay: '250ms', dur: '6.2s' },
  { left: '51%', top: '40%', size: 5, delay: '100ms', dur: '8.0s' },
  { left: '58%', top: '64%', size: 3, delay: '850ms', dur: '7.2s' },
  { left: '67%', top: '48%', size: 4, delay: '400ms', dur: '7.8s' },
  { left: '75%', top: '72%', size: 3, delay: '1100ms', dur: '6.8s' },
  { left: '84%', top: '56%', size: 3, delay: '500ms', dur: '7.5s' },
];

function shouldShowRoyalCurtain(): boolean {
  if (typeof window === 'undefined') return false;
  // Respect reduced-motion accessibility preferences
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  // Keep QR verification scans immediate when someone verifies an offer letter
  const hash = window.location.hash || '';
  if (hash === '#verify' || hash.startsWith('#verify=')) {
    return false;
  }
  return true;
}

export const RoyalCurtain: React.FC = () => {
  const [phase, setPhase] = useState<CurtainPhase>(() =>
    shouldShowRoyalCurtain() ? 'hold' : 'done'
  );
  const [fastExit, setFastExit] = useState(false);

  const handleSkip = useCallback(() => {
    setFastExit(true);
    setPhase((prev) => (prev === 'done' ? 'done' : 'parting'));
  }, []);

  useEffect(() => {
    if (phase === 'done') return;

    // Brief hushed royal hold before the 8.8s slow-motion velvet parting (~10s total)
    if (phase === 'hold') {
      const openTimer = window.setTimeout(() => {
        setPhase('parting');
      }, 1200);
      return () => window.clearTimeout(openTimer);
    }

    // Unmount cleanly once curtains finish their 10-second slow-motion glide
    const doneDelay = fastExit ? 560 : 8800;
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, doneDelay);
    return () => window.clearTimeout(doneTimer);
  }, [phase, fastExit]);

  // Allow keyboard Escape / Space / Enter to skip immediately
  useEffect(() => {
    if (phase === 'done') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleSkip]);

  if (phase === 'done') return null;

  const isParting = phase === 'parting';

  return (
    <div
      className={`royal-curtain-stage no-print ${isParting ? 'is-parting pointer-events-none' : 'pointer-events-auto'} ${
        fastExit ? 'is-fast' : ''
      }`}
      onClick={!isParting ? handleSkip : undefined}
      role="presentation"
      aria-label="SarlaYash Blessings Internships 2027 royal opening curtain"
    >
      {/* Warm golden stage spotlight glowing behind the parting center seam */}
      <div className="royal-spotlight" aria-hidden="true" />

      {/* Subtle floating golden dust motes */}
      <div className="royal-motes" aria-hidden="true">
        {DUST_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="royal-mote"
            style={
              {
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: m.delay,
                animationDuration: m.dur,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Left Crimson Velvet Drape */}
      <div className="royal-drape royal-drape-left" aria-hidden="true">
        <div className="royal-velvet-sheen" />
        <div className="royal-gold-braid royal-gold-braid-right" />
        <div className="royal-bottom-hem" />
      </div>

      {/* Right Crimson Velvet Drape */}
      <div className="royal-drape royal-drape-right" aria-hidden="true">
        <div className="royal-velvet-sheen" />
        <div className="royal-gold-braid royal-gold-braid-left" />
        <div className="royal-bottom-hem" />
      </div>

      {/* Overhead Scalloped Royal Valance & Burnished Gold Fringe */}
      <div className="royal-valance" aria-hidden="true">
        <svg
          className="w-full h-full block"
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="valanceVelvet" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2A0308" />
              <stop offset="48%" stopColor="#6D0A19" />
              <stop offset="85%" stopColor="#46050F" />
              <stop offset="100%" stopColor="#240206" />
            </linearGradient>
            <linearGradient id="goldTrim" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8A651A" />
              <stop offset="25%" stopColor="#E6C365" />
              <stop offset="50%" stopColor="#FFF0B8" />
              <stop offset="75%" stopColor="#CAA040" />
              <stop offset="100%" stopColor="#7C5914" />
            </linearGradient>
          </defs>
          {/* Scalloped royal swags */}
          <path
            d="M0,0 H1200 V46 Q1100,116 1000,48 Q900,116 800,48 Q700,116 600,48 Q500,116 400,48 Q300,116 200,48 Q100,116 0,46 Z"
            fill="url(#valanceVelvet)"
          />
          {/* Subtle velvet fold highlights inside swags */}
          <path
            d="M0,0 H1200 V14 H0 Z"
            fill="#1A0104"
            fillOpacity="0.65"
          />
          {/* Burnished gold scalloped fringe line */}
          <path
            d="M0,46 Q100,116 200,48 Q300,116 400,48 Q500,116 600,48 Q700,116 800,48 Q900,116 1000,48 Q1100,116 1200,46"
            fill="none"
            stroke="url(#goldTrim)"
            strokeWidth="5"
          />
          <path
            d="M0,51 Q100,121 200,53 Q300,121 400,53 Q500,121 600,53 Q700,121 800,53 Q900,121 1000,53 Q1100,121 1200,51"
            fill="none"
            stroke="#F5DC8E"
            strokeOpacity="0.7"
            strokeWidth="2"
            strokeDasharray="3 5"
          />
        </svg>
      </div>

      {/* Center Royal Crest & Title */}
      <div className="royal-crest-wrap" aria-hidden="true">
        <div className="royal-crest-ring">
          <div className="royal-crest-inner">
            <img
              src={APP_LOGO_URL}
              alt="SarlaYash emblem"
              className="w-14 h-14 sm:w-20 sm:h-20 object-contain rounded-full"
            />
          </div>
        </div>

        <div className="mt-5 sm:mt-6 text-center px-6 max-w-xl">
          <p className="text-[11px] sm:text-[12px] tracking-[0.28em] uppercase font-medium text-[#F1D58A]">
            SarlaYash Learning Solutions LLP
          </p>
          <h2
            className="mt-2 text-[22px] sm:text-[34px] font-bold tracking-tight text-[#FFF8E7] leading-[1.15]"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            Blessings Internships 2027
          </h2>
          <div className="mt-3 flex items-center justify-center gap-3">
            <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#CAA040]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#F2D680]" />
            <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#CAA040]" />
          </div>
          <p className="mt-2.5 text-[12.5px] sm:text-[14px] italic text-[#F5E6C4]/90 tracking-wide">
            Legacy of Values. Future of Learning.
          </p>
        </div>
      </div>

      {/* Subtle Skip Control stays clickable throughout the slow-motion reveal */}
      {!fastExit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSkip();
          }}
          className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-30 pointer-events-auto min-h-[40px] px-4 py-1.5 rounded-full bg-black/45 hover:bg-black/65 border border-[#CAA040]/50 text-[#F8E7BA] text-[12px] font-medium tracking-[0.12em] uppercase backdrop-blur-sm transition-colors cursor-pointer"
        >
          Skip
        </button>
      )}
    </div>
  );
};
